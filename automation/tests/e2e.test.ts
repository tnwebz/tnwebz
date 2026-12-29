import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";

import { loadAutopilotConfig } from "../config/env.ts";
import { AutopilotDatabase } from "../database/client.ts";
import { evaluateDueState } from "../scheduler/due-check.ts";
import {
  enqueueLocalCommand,
  isAuthorizedCommandType,
  syncSnapshotToFirestore,
  validateCommandRecord,
} from "../integrations/firestore-sync.ts";
import {
  isDeployFileAllowed,
  preflightDeploymentCheck,
  recordDeploymentAndEvaluateRollback,
  verifyProductionHealth,
} from "../deploy/deployment-engine.ts";
import { dispatchDashboardNotification } from "../notifications/notifier.ts";
import { writeHtmlSummaryReport } from "../reports/scheduled-reports.ts";
import {
  getDashboardSummarySnapshot,
  getIntelligenceDashboardSnapshot,
} from "../reports/report-writer.ts";

function makeTempCfg(name: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `tnwebz-e2e-${name}-`));
  const cfg = loadAutopilotConfig(
    {
      dbPath: path.join(dir, "autopilot.db"),
      reportsDir: path.join(dir, "reports"),
      logsDir: path.join(dir, "logs"),
      backupsDir: path.join(dir, "backups"),
      lockFilePath: path.join(dir, "autopilot.lock"),
      enabled: true,
    },
    dir
  );
  return { dir, cfg };
}

test("1. 5-day offline catch-up & Migration v3 tables", () => {
  const { dir, cfg } = makeTempCfg("offline5d");
  const db = new AutopilotDatabase(cfg.dbPath);
  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    db.db
      .prepare(
        "INSERT OR REPLACE INTO automation_settings (site_id, key, value, updated_at) VALUES (?, 'enabled', 'true', ?)"
      )
      .run(cfg.siteId, new Date().toISOString());

    const fiveDaysAgo = new Date(Date.now() - 120 * 3600 * 1000).toISOString();
    db.db
      .prepare(
        "INSERT INTO execution_runs (run_id, site_id, mode, dry_run, status, trigger_source, started_at, finished_at) VALUES ('old_run', ?, 'monitor', 0, 'completed', 'sched', ?, ?)"
      )
      .run(cfg.siteId, fiveDaysAgo, fiveDaysAgo);

    const due = evaluateDueState(db, cfg, Date.now());
    assert.equal(due.due, true);
    assert.match(due.reason, /Due task groups/i);
  } finally {
    db.close();
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore Windows temp cleanup lock
    }
  }
});

test("2. Firestore sync fallback, command queue allowlist, expiration & deduplication", async () => {
  const { dir, cfg } = makeTempCfg("sync");
  try {
    const db = new AutopilotDatabase(cfg.dbPath);
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");

    const snap = getDashboardSummarySnapshot(db, cfg);
    const intel = getIntelligenceDashboardSnapshot(db, cfg);
    const syncRes = await syncSnapshotToFirestore(db, { ...cfg, dryRun: true }, snap, intel);
    assert.equal(syncRes.synced, false);
    assert.equal(syncRes.status, "UNCONFIGURED");

    // Command allowlist & arbitrary command rejection
    assert.equal(isAuthorizedCommandType("RUN_FULL_CYCLE"), true);
    assert.equal(isAuthorizedCommandType("EXEC_SHELL_RM_RF"), false);
    assert.equal(
      validateCommandRecord({
        commandId: "c1",
        commandType: "RUN_FULL_CYCLE",
        issuedAt: "2020-01-01T00:00:00.000Z",
        expiresAt: "2020-01-02T00:00:00.000Z",
      }).valid,
      false
    );

    const q1 = enqueueLocalCommand(db, cfg.siteId, "cmd_1", "RUN_FULL_CYCLE", 24);
    assert.equal(q1.accepted, true);
    const qDup = enqueueLocalCommand(db, cfg.siteId, "cmd_1", "RUN_FULL_CYCLE", 24);
    assert.equal(qDup.accepted, false);
    const qBad = enqueueLocalCommand(db, cfg.siteId, "cmd_2", "ARBITRARY_JS", 24);
    assert.equal(qBad.accepted, false);

    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 30 });
  }
});

test("3. Deployment allowlist, health check & rollback loop protection", async () => {
  const { dir, cfg } = makeTempCfg("deploy");
  try {
    assert.equal(isDeployFileAllowed("src/app/pricing/page.tsx"), true);
    assert.equal(isDeployFileAllowed(".env.autopilot"), false);
    assert.equal(isDeployFileAllowed("src/lib/AdminContext.tsx"), false);
    assert.equal(isDeployFileAllowed("src/lib/pricing-config.ts"), false);

    const pre = preflightDeploymentCheck(dir, cfg, ["src/app/page.tsx"]);
    assert.equal(pre.allowed, false); // monitor mode & autoDeploy=false

    // Simulated failing production health check & rollback limit (max 2 in 24h)
    const db = new AutopilotDatabase(cfg.dbPath);
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");

    const r1 = recordDeploymentAndEvaluateRollback(db, {
      deploymentId: "d1",
      runId: "run1",
      siteId: cfg.siteId,
      prevCommit: "abc123",
      newCommit: "def456",
      changedFiles: ["src/app/page.tsx"],
      healthPassed: false,
    });
    assert.equal(r1.rollbackTriggered, true);

    const r2 = recordDeploymentAndEvaluateRollback(db, {
      deploymentId: "d2",
      runId: "run2",
      siteId: cfg.siteId,
      prevCommit: "abc123",
      newCommit: "ghi789",
      changedFiles: ["src/app/page.tsx"],
      healthPassed: false,
    });
    assert.equal(r2.rollbackTriggered, true);

    const r3 = recordDeploymentAndEvaluateRollback(db, {
      deploymentId: "d3",
      runId: "run3",
      siteId: cfg.siteId,
      prevCommit: "abc123",
      newCommit: "jkl000",
      changedFiles: ["src/app/page.tsx"],
      healthPassed: false,
    });
    assert.equal(r3.rollbackTriggered, false);
    assert.match(r3.reason, /Rollback limit reached/);

    // Verify health check catches noindex & deprecated pricing on mock server
    const server = http.createServer((req, res) => {
      if (req.url === "/robots.txt" || req.url === "/sitemap.xml") {
        res.writeHead(200);
        res.end("ok");
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html" });
      if (req.url === "/pricing") {
        res.end("<html><body>Starter ₹3,999</body></html>");
        return;
      }
      res.end('<html><head><meta name="robots" content="noindex"></head><body>ok</body></html>');
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const addr = server.address() as { port: number };
    const health = await verifyProductionHealth(`http://127.0.0.1:${addr.port}`);
    server.close();
    assert.equal(health.healthy, false);
    assert.ok(health.failures.length > 0);

    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 30 });
  }
});

test("4. Notification cooldown, secret redaction & HTML report output", () => {
  const { dir, cfg } = makeTempCfg("notif");
  try {
    const db = new AutopilotDatabase(cfg.dbPath);
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");

    const n1 = dispatchDashboardNotification(db, {
      siteId: cfg.siteId,
      runId: "r1",
      alertKey: "CRITICAL_SITE_DOWN",
      severity: "CRITICAL",
      title: "Site check Bearer secret_tok_123",
      body: "Failed check",
      cooldownHours: 24,
    });
    assert.equal(n1.sent, true);

    const n2 = dispatchDashboardNotification(db, {
      siteId: cfg.siteId,
      runId: "r2",
      alertKey: "CRITICAL_SITE_DOWN",
      severity: "CRITICAL",
      title: "Site check",
      body: "Failed check",
      cooldownHours: 24,
    });
    assert.equal(n2.sent, false); // suppressed by cooldown

    const stored = db.db
      .prepare("SELECT title FROM notifications WHERE site_id = ? LIMIT 1")
      .get(cfg.siteId) as { title: string };
    assert.ok(!stored.title.includes("secret_tok_123"));

    fs.mkdirSync(cfg.reportsDir, { recursive: true });
    const htmlPath = writeHtmlSummaryReport(cfg.reportsDir, "r1", cfg.siteUrl, [], []);
    assert.ok(fs.existsSync(htmlPath));

    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 30 });
  }
});
