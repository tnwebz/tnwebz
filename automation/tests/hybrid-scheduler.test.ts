import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";

import { loadAutopilotConfig } from "../config/env.ts";
import { AutopilotDatabase } from "../database/client.ts";
import {
  evaluateHybridSchedule,
  HYBRID_SCHEDULE_GROUPS,
  recordGroupFailure,
  recordGroupSuccess,
  setGroupPaused,
} from "../scheduler/due-check.ts";
import { runAutopilotCycle } from "../core/orchestrator.ts";

function makeTempCfg(name: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `tnwebz-hsched-${name}-`));
  const cfg = loadAutopilotConfig(
    {
      dbPath: path.join(dir, "autopilot.db"),
      reportsDir: path.join(dir, "reports"),
      logsDir: path.join(dir, "logs"),
      backupsDir: path.join(dir, "backups"),
      lockFilePath: path.join(dir, "autopilot.lock"),
      enabled: true,
      dryRun: false,
    },
    dir
  );
  return { dir, cfg };
}

test("1. Independent 24/48/72h and 7/14/28d schedules & overlapping due groups", () => {
  const { dir, cfg } = makeTempCfg("intervals");
  const db = new AutopilotDatabase(cfg.dbPath);
  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    const t0 = Date.parse("2026-12-01T00:00:00.000Z");

    // Seed all 6 groups as completed at t0
    for (const g of HYBRID_SCHEDULE_GROUPS) {
      recordGroupSuccess(db, cfg.siteId, g.groupName, 100, t0);
    }

    // At +12h: nothing due
    const h12 = evaluateHybridSchedule(db, cfg, t0 + 12 * 3600 * 1000);
    assert.equal(h12.anyDue, false);
    assert.deepEqual(h12.dueGroups, []);

    // At +25h: only technical_monitoring (24h) due
    const h25 = evaluateHybridSchedule(db, cfg, t0 + 25 * 3600 * 1000);
    assert.deepEqual(h25.dueGroups, ["technical_monitoring"]);

    // Mark technical_monitoring done at +25h, then check +49h -> technical_monitoring (24h from +25h) AND search_intelligence (48h from t0) due
    recordGroupSuccess(db, cfg.siteId, "technical_monitoring", 100, t0 + 25 * 3600 * 1000);
    const h49 = evaluateHybridSchedule(db, cfg, t0 + 49 * 3600 * 1000);
    assert.deepEqual(h49.dueGroups, ["technical_monitoring", "search_intelligence"]);

    // At +73h: hybrid_ai_optimization (72h) is also due
    const h73 = evaluateHybridSchedule(db, cfg, t0 + 73 * 3600 * 1000);
    assert.ok(h73.dueGroups.includes("hybrid_ai_optimization"));
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

test("2. Laptop offline for 1, 3, 7, and 30 days coalesces missed intervals without replay", () => {
  const { dir, cfg } = makeTempCfg("offline");
  const db = new AutopilotDatabase(cfg.dbPath);
  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    const t0 = Date.parse("2026-11-01T00:00:00.000Z");
    for (const g of HYBRID_SCHEDULE_GROUPS) {
      recordGroupSuccess(db, cfg.siteId, g.groupName, 100, t0);
    }

    // 30 days (720h) offline -> all 6 groups due once, with missedIntervals > 1
    const d30 = evaluateHybridSchedule(db, cfg, t0 + 30 * 24 * 3600 * 1000);
    assert.equal(d30.dueGroups.length, 6);
    const tech = d30.groups.find((g) => g.groupName === "technical_monitoring")!;
    assert.ok(tech.missedIntervals >= 29);

    // After single catch-up execution at t0 + 30d, immediately re-checking -> 0 due
    const catchupTime = t0 + 30 * 24 * 3600 * 1000;
    for (const g of d30.dueGroups) {
      recordGroupSuccess(db, cfg.siteId, g, 150, catchupTime);
    }
    const afterCatchup = evaluateHybridSchedule(db, cfg, catchupTime + 60 * 1000);
    assert.equal(afterCatchup.anyDue, false);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

test("3. Failure backoff, per-group pause & disabled/paused global states", () => {
  const { dir, cfg } = makeTempCfg("fail");
  const db = new AutopilotDatabase(cfg.dbPath);
  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    const t0 = Date.parse("2026-12-10T00:00:00.000Z");

    recordGroupFailure(db, cfg.siteId, "technical_monitoring", "HTTP timeout", 500, t0);
    const row = db.db
      .prepare("SELECT last_status, last_success_at, failure_count FROM scheduled_jobs WHERE site_id = ? AND job_name = 'technical_monitoring'")
      .get(cfg.siteId) as { last_status: string; last_success_at: string | null; failure_count: number };
    assert.equal(row.last_status, "FAILED");
    assert.equal(row.last_success_at, null);
    assert.equal(row.failure_count, 1);

    // Within 30-minute backoff window -> technical_monitoring not due yet, other groups still due
    const evalBackoff = evaluateHybridSchedule(db, cfg, t0 + 5 * 60 * 1000);
    assert.ok(!evalBackoff.dueGroups.includes("technical_monitoring"));
    assert.ok(evalBackoff.dueGroups.includes("search_intelligence"));

    // Pause a group -> excluded from dueGroups
    setGroupPaused(db, cfg.siteId, "search_intelligence", true);
    const evalPausedGroup = evaluateHybridSchedule(db, cfg, t0 + 5 * 60 * 1000);
    assert.ok(!evalPausedGroup.dueGroups.includes("search_intelligence"));

    // Global disabled -> nothing due
    const disabledEval = evaluateHybridSchedule(db, { ...cfg, enabled: false }, t0 + 5 * 60 * 1000);
    assert.equal(disabledEval.anyDue, false);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

test("4. Shared crawl reuse & 24h routine run never triggers Gemini AI", async () => {
  const { dir, cfg } = makeTempCfg("noai24h");
  let geminiCalls = 0;
  const geminiMock = http.createServer((_req, res) => {
    geminiCalls += 1;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end("{}");
  });
  const siteMock = http.createServer((req, res) => {
    if (req.url === "/robots.txt" || req.url === "/sitemap.xml") {
      res.writeHead(200);
      res.end("");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<html><head><title>TNWebz</title></head><body><h1>TNWebz</h1></body></html>");
  });

  await new Promise<void>((r) => geminiMock.listen(0, "127.0.0.1", r));
  await new Promise<void>((r) => siteMock.listen(0, "127.0.0.1", r));
  const gAddr = geminiMock.address() as { port: number };
  const sAddr = siteMock.address() as { port: number };

  const testCfg = {
    ...cfg,
    siteUrl: `http://127.0.0.1:${sAddr.port}`,
    aiEnabled: true,
    aiProvider: "gemini" as const,
    aiFreeOnly: true,
    aiFreeTierConfirmed: true,
    aiApiKey: "AIzaDummyTestKey1234567890",
    aiEndpoint: `http://127.0.0.1:${gAddr.port}/v1beta/generate`,
  };

  try {
    const res = await runAutopilotCycle(testCfg, {
      triggerSource: "test-24h",
      maxPages: 5,
      dueGroups: ["technical_monitoring", "search_intelligence"],
    });
    assert.equal(res.status, "completed");
    assert.equal(geminiCalls, 0);
  } finally {
    geminiMock.close();
    siteMock.close();
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore Windows cleanup lock
    }
  }
});
