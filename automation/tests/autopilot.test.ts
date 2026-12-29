import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { execFileSync } from "node:child_process";

import { loadAutopilotConfig } from "../config/env.ts";
import { AutopilotDatabase } from "../database/client.ts";
import { evaluateDueState } from "../scheduler/due-check.ts";
import { acquireExecutionLock, releaseExecutionLock } from "../utils/lock.ts";
import { redactSecrets } from "../utils/logger.ts";
import { fetchWithRetry } from "../utils/http.ts";
import { isMainDomainUrl, runGscSync } from "../integrations/gsc.ts";
import { runGa4Sync } from "../integrations/ga4.ts";
import { runBingSync, submitIndexNowBatch } from "../integrations/bing.ts";
import { crawlWebsite, normalizeUrlForSite } from "../crawlers/site-crawler.ts";
import {
  analyzeCrawledPages,
  syncIssuesToDb,
  type PreviousPageSnapshot,
} from "../monitors/technical-seo.ts";
import { applyIsolatedSafeRepair, generateRepairProposals } from "../repairs/repair-engine.ts";
import { runAutopilotCycle } from "../core/orchestrator.ts";
import type { CrawledPage } from "../types.ts";

function safeRm(dir: string) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {
    // ignore Windows temp cleanup lock
  }
}

function makeTempEnv(name: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `tnwebz-autopilot-${name}-`));
  const cfg = loadAutopilotConfig(
    {
      dbPath: path.join(dir, "autopilot.db"),
      reportsDir: path.join(dir, "reports"),
      logsDir: path.join(dir, "logs"),
      backupsDir: path.join(dir, "backups"),
      lockFilePath: path.join(dir, "autopilot.lock"),
      enabled: true,
      dryRun: false,
      googleServiceAccountKeyPath: "",
      ga4PropertyId: "",
      bingApiKey: "",
      indexnowKey: "",
      psiApiKey: "",
    },
    dir
  );
  return { dir, cfg };
}

test("1 & 2. Database initialization, migrations, baseline seed, and integrity", () => {
  const { dir, cfg } = makeTempEnv("db");
  try {
    const db = new AutopilotDatabase(cfg.dbPath);
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    db.seedHistoricalBaseline(cfg.siteId);
    db.seedHistoricalBaseline(cfg.siteId);
    const baselineCount = db.db
      .prepare("SELECT COUNT(*) AS c FROM search_performance WHERE site_id = ? AND is_baseline = 1")
      .get(cfg.siteId) as { c: number };
    assert.equal(baselineCount.c, 1);
    assert.equal(db.checkIntegrity(), true);

    const tables = db.db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[];
    const names = new Set(tables.map((t) => t.name));
    for (const req of [
      "websites",
      "automation_settings",
      "execution_runs",
      "job_status",
      "page_inventory",
      "page_snapshots",
      "website_changes",
      "seo_issues",
      "seo_repairs",
      "indexing_history",
      "search_performance",
      "keyword_history",
      "page_performance",
      "analytics_metrics",
      "conversion_metrics",
      "structured_data_checks",
      "indexnow_submissions",
    ]) {
      assert.ok(names.has(req), `Missing table ${req}`);
    }
    db.close();
  } finally {
    safeRm(dir);
  }
});

test("3, 4 & 5. 72h scheduling, missed execution recovery, and restart persistence", () => {
  const { dir, cfg } = makeTempEnv("sched");
  try {
    let db = new AutopilotDatabase(cfg.dbPath);
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    db.db
      .prepare(
        "INSERT OR REPLACE INTO automation_settings (site_id, key, value, updated_at) VALUES (?, 'enabled', 'true', ?)"
      )
      .run(cfg.siteId, new Date().toISOString());

    // No previous run => due immediately
    const first = evaluateDueState(db, cfg, Date.now());
    assert.equal(first.due, true);

    // Record completed production run 10 hours ago => not due
    const tenHoursAgo = new Date(Date.now() - 10 * 3600 * 1000).toISOString();
    db.db
      .prepare(
        "INSERT INTO execution_runs (run_id, site_id, mode, dry_run, status, trigger_source, started_at, finished_at) VALUES ('r1', ?, 'monitor', 0, 'completed', 'test', ?, ?)"
      )
      .run(cfg.siteId, tenHoursAgo, tenHoursAgo);

    const notDue = evaluateDueState(db, cfg, Date.now());
    assert.equal(notDue.due, false);

    // Simulate restart (close and reopen DB) and evaluate 73h later => due
    db.close();
    db = new AutopilotDatabase(cfg.dbPath);
    const futureMs = Date.parse(tenHoursAgo) + 73 * 3600 * 1000;
    const dueLater = evaluateDueState(db, cfg, futureMs);
    assert.equal(dueLater.due, true);
    db.close();
  } finally {
    safeRm(dir);
  }
});

test("6 & 7. Duplicate lock prevention and stale lock recovery", () => {
  const { dir, cfg } = makeTempEnv("lock");
  try {
    const l1 = acquireExecutionLock(cfg.lockFilePath, "run_1");
    assert.equal(l1.acquired, true);

    // Same live process PID => duplicate lock blocked
    const l2 = acquireExecutionLock(cfg.lockFilePath, "run_2");
    assert.equal(l2.acquired, false);

    releaseExecutionLock(cfg.lockFilePath, "run_1");

    // Write a stale lock with non-existent PID
    fs.writeFileSync(
      cfg.lockFilePath,
      JSON.stringify({ runId: "dead_run", pid: 99999999, acquiredAtUtc: new Date(0).toISOString() }),
      "utf8"
    );
    const l3 = acquireExecutionLock(cfg.lockFilePath, "run_3", 1000);
    assert.equal(l3.acquired, true);
    releaseExecutionLock(cfg.lockFilePath, "run_3");
  } finally {
    safeRm(dir);
  }
});

test("8. Interrupted job recovery", () => {
  const { dir, cfg } = makeTempEnv("recover");
  try {
    const db = new AutopilotDatabase(cfg.dbPath);
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    db.db
      .prepare(
        "INSERT OR REPLACE INTO automation_settings (site_id, key, value, updated_at) VALUES (?, 'enabled', 'true', ?)"
      )
      .run(cfg.siteId, new Date().toISOString());
    db.db
      .prepare(
        "INSERT INTO execution_runs (run_id, site_id, mode, dry_run, status, trigger_source, started_at) VALUES ('interrupted_1', ?, 'monitor', 0, 'running', 'test', ?)"
      )
      .run(cfg.siteId, new Date().toISOString());

    const due = evaluateDueState(db, cfg);
    assert.equal(due.due, true);
    assert.match(due.reason, /Recovery required/);
    db.close();
  } finally {
    safeRm(dir);
  }
});

test("9. Missing credentials handled gracefully without throwing", async () => {
  const { dir, cfg } = makeTempEnv("creds");
  try {
    const gsc = await runGscSync(cfg, []);
    const ga4 = await runGa4Sync(cfg);
    const bing = await runBingSync(cfg);
    assert.equal(gsc.status, "UNCONFIGURED");
    assert.equal(ga4.status, "UNCONFIGURED");
    assert.equal(bing.status, "UNCONFIGURED");
  } finally {
    safeRm(dir);
  }
});

test("10 & 11. Network outage & 429 rate-limit retry handling", async () => {
  let attempts = 0;
  const server = http.createServer((_req, res) => {
    attempts += 1;
    if (attempts < 3) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "rate_limited" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  try {
    const res = await fetchWithRetry(`http://127.0.0.1:${addr.port}/test`, {
      retries: 3,
      baseDelayMs: 10,
      timeoutMs: 2000,
    });
    assert.equal(res.status, 200);
    assert.equal(attempts, 3);

    await assert.rejects(() =>
      fetchWithRetry("http://127.0.0.1:1/unreachable", { retries: 1, baseDelayMs: 5, timeoutMs: 300 })
    );
  } finally {
    server.close();
  }
});

test("12 & 13. Subdomain exclusion & URL normalization", () => {
  assert.equal(isMainDomainUrl("https://tnwebz.com/services/website-development"), true);
  assert.equal(isMainDomainUrl("https://client.tnwebz.com/"), false);
  assert.equal(
    normalizeUrlForSite("https://sub.tnwebz.com/foo", "https://tnwebz.com", "https://tnwebz.com"),
    null
  );
  assert.equal(
    normalizeUrlForSite("/pricing#starter", "https://tnwebz.com", "https://tnwebz.com"),
    "https://tnwebz.com/pricing"
  );
});

test("14, 15, 16, 17, 18 & 19. Local HTTP crawl, sitemap, changes, IndexNow dry-run & issue lifecycle", async () => {
  const { dir, cfg } = makeTempEnv("crawl");
  let pageTwoPresent = true;
  const server = http.createServer((req, res) => {
    const url = req.url ?? "/";
    if (url === "/robots.txt") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(`User-agent: *\nAllow: /\nSitemap: http://127.0.0.1:${addr.port}/sitemap.xml\n`);
      return;
    }
    if (url === "/sitemap.xml") {
      res.writeHead(200, { "Content-Type": "application/xml" });
      res.end(
        `<urlset><url><loc>http://127.0.0.1:${addr.port}/</loc></url>` +
          (pageTwoPresent ? `<url><loc>http://127.0.0.1:${addr.port}/pricing</loc></url>` : "") +
          `</urlset>`
      );
      return;
    }
    if (url === "/") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(
        `<!doctype html><html><head><title>TNWebz Home</title><meta name="description" content="Home desc"><link rel="canonical" href="http://127.0.0.1:${addr.port}/"></head><body><h1>TNWebz</h1>` +
          (pageTwoPresent ? `<a href="/pricing">Pricing</a>` : "") +
          `</body></html>`
      );
      return;
    }
    if (url === "/pricing" && pageTwoPresent) {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<!doctype html><html><head><title>Pricing | TNWebz</title><meta name="description" content="Pricing desc"><link rel="canonical" href="http://127.0.0.1:${addr.port}/pricing"></head><body><h1>Pricing ₹7,499</h1></body></html>`);
      return;
    }
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end("Not Found");
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const localCfg = { ...cfg, siteUrl: `http://127.0.0.1:${addr.port}`, dryRun: true };

  try {
    const res1 = await runAutopilotCycle(localCfg, { triggerSource: "test-1", maxPages: 10 });
    assert.equal(res1.status, "completed", res1.error);
    assert.equal(res1.pagesCrawled, 2);
    assert.equal(res1.changesCount, 2); // 2 NEW_PAGE

    // Run 2 unchanged -> 0 changes
    const res2 = await runAutopilotCycle(localCfg, { triggerSource: "test-2", maxPages: 10 });
    assert.equal(res2.status, "completed");
    assert.equal(res2.changesCount, 0);

    // IndexNow dry-run prevents external submission
    const inRes = await submitIndexNowBatch({ ...localCfg, indexnowKey: "abc" }, [
      `${localCfg.siteUrl}/pricing`,
    ]);
    assert.equal(inRes.dryRun, true);
    assert.equal(inRes.httpStatus, null);

    // Remove /pricing -> detects REMOVED_PAGE
    pageTwoPresent = false;
    const crawl3 = await crawlWebsite(localCfg, 10);
    const db = new AutopilotDatabase(localCfg.dbPath);
    const prevMap = new Map<string, PreviousPageSnapshot>([
      [
        `${localCfg.siteUrl}/`,
        {
          url: `${localCfg.siteUrl}/`,
          status: 200,
          contentFingerprint: crawl3.pages[0].contentFingerprint,
          metadataFingerprint: crawl3.pages[0].metadataFingerprint,
          linksFingerprint: crawl3.pages[0].linksFingerprint,
          schemaFingerprint: crawl3.pages[0].schemaFingerprint,
        },
      ],
      [
        `${localCfg.siteUrl}/pricing`,
        {
          url: `${localCfg.siteUrl}/pricing`,
          status: 200,
          contentFingerprint: "old",
          metadataFingerprint: "old",
          linksFingerprint: "old",
          schemaFingerprint: "old",
        },
      ],
    ]);
    const analyzed = analyzeCrawledPages(crawl3.pages, prevMap, Array.from(crawl3.sitemapUrls), localCfg);
    assert.ok(analyzed.changes.some((c) => c.changeType === "REMOVED_PAGE"));

    // Issue lifecycle: OPEN -> CONFIRMED -> RESOLVED -> REOPENED
    const t1 = syncIssuesToDb(
      db,
      localCfg.siteId,
      [
        {
          ruleId: "MISSING_CANONICAL",
          url: `${localCfg.siteUrl}/x`,
          severity: "HIGH",
          title: "Missing canonical",
          description: "desc",
          evidence: "ev",
          status: "OPEN",
        },
      ],
      new Date().toISOString()
    );
    assert.equal(t1.opened, 1);

    const t2 = syncIssuesToDb(db, localCfg.siteId, [], new Date().toISOString());
    assert.equal(t2.resolved, 1);

    const t3 = syncIssuesToDb(
      db,
      localCfg.siteId,
      [
        {
          ruleId: "MISSING_CANONICAL",
          url: `${localCfg.siteUrl}/x`,
          severity: "HIGH",
          title: "Missing canonical",
          description: "desc",
          evidence: "ev",
          status: "OPEN",
        },
      ],
      new Date().toISOString()
    );
    assert.equal(t3.reopened, 1);
    db.close();
  } finally {
    server.close();
    safeRm(dir);
  }
});

test("20. Repair proposal & isolated guardrail rejection", () => {
  const { dir, cfg } = makeTempEnv("repair");
  try {
    const proposals = generateRepairProposals(
      [
        {
          ruleId: "MISSING_CANONICAL",
          url: "https://tnwebz.com/pricing",
          severity: "HIGH",
          title: "Missing canonical",
          description: "desc",
          evidence: "ev",
          status: "CONFIRMED",
        },
      ],
      cfg
    );
    assert.equal(proposals.length, 1);
    const res = applyIsolatedSafeRepair(dir, proposals[0], cfg);
    assert.equal(res.applied, false);
  } finally {
    safeRm(dir);
  }
});

test("21. Credential redaction", () => {
  const input =
    "Authorization: Bearer ya29.secret_token_123 -----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY----- AIzaSyDummyKey1234567890";
  const out = redactSecrets(input);
  assert.ok(!out.includes("ya29.secret_token_123"));
  assert.ok(!out.includes("BEGIN PRIVATE KEY"));
  assert.ok(!out.includes("AIzaSyDummyKey1234567890"));
});

test("22. Config persistence & PowerShell scheduler scripts parse cleanly", () => {
  const scriptsDir = path.resolve(process.cwd(), "automation", "scheduler");
  const psFiles = [
    "install-scheduler.ps1",
    "status-scheduler.ps1",
    "remove-scheduler.ps1",
    "pause-scheduler.ps1",
    "resume-scheduler.ps1",
    "repair-scheduler.ps1",
  ];
  for (const f of psFiles) {
    const full = path.join(scriptsDir, f);
    assert.ok(fs.existsSync(full), `Missing ${f}`);
  }

  // Validate PowerShell syntax using System.Management.Automation.Language.Parser
  const parseCmd = psFiles
    .map((f) => {
      const p = path.join(scriptsDir, f).replace(/'/g, "''");
      return `$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('${p}',[ref]$null,[ref]$e); if($e.Count -gt 0){ throw ('Parse error in ${f}: ' + $e[0].Message) }`;
    })
    .join("; ");

  execFileSync("powershell", ["-NoProfile", "-Command", parseCmd], { stdio: "pipe" });
});
