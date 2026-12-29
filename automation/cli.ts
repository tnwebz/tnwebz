import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadAutopilotConfig } from "./config/env.ts";
import { AutopilotDatabase } from "./database/client.ts";
import { runAutopilotCycle } from "./core/orchestrator.ts";
import { evaluateDueState, evaluateHybridSchedule } from "./scheduler/due-check.ts";
import { sendWindowsToastNotification } from "./notifications/notifier.ts";
import { getDashboardSummarySnapshot, getIntelligenceDashboardSnapshot } from "./reports/report-writer.ts";
import { crawlWebsite } from "./crawlers/site-crawler.ts";
import { analyzeKeywordOpportunities, detectCannibalization } from "./analyzers/keyword-intelligence.ts";
import { analyzeLocalSeo } from "./analyzers/local-seo-intelligence.ts";
import { runCompetitorIntelligence } from "./analyzers/competitor-intelligence.ts";
import { analyzeAeoReadiness } from "./analyzers/aeo-intelligence.ts";
import { runGeoMonitoring } from "./analyzers/geo-intelligence.ts";
import { generateContentProposals } from "./analyzers/content-optimization.ts";
import { analyzeInternalLinking } from "./analyzers/internal-linking.ts";
import { discoverBlogOpportunities } from "./analyzers/blog-discovery.ts";
import { AiProviderClient } from "./integrations/ai-provider.ts";
import { syncSnapshotToFirestore } from "./integrations/firestore-sync.ts";

function printJson(obj: unknown): void {
  console.log(JSON.stringify(obj, null, 2));
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cmd = args[0] ?? "status";
  const urlFlagIdx = args.indexOf("--url");
  const maxPagesIdx = args.indexOf("--max-pages");
  const siteUrlOverride = urlFlagIdx >= 0 ? args[urlFlagIdx + 1] : undefined;
  const maxPages = maxPagesIdx >= 0 ? Number(args[maxPagesIdx + 1]) : undefined;

  const config = loadAutopilotConfig(
    siteUrlOverride ? { siteUrl: siteUrlOverride } : {}
  );

  switch (cmd) {
    case "setup": {
      const db = new AutopilotDatabase(config.dbPath);
      db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
      db.seedHistoricalBaseline(config.siteId);
      const integrity = db.checkIntegrity();
      const snap = getDashboardSummarySnapshot(db, config);
      db.close();
      fs.mkdirSync(config.reportsDir, { recursive: true });
      fs.mkdirSync(config.logsDir, { recursive: true });
      fs.mkdirSync(config.backupsDir, { recursive: true });
      const schedulerReady = fs.existsSync(
        path.resolve(process.cwd(), "automation", "scheduler", "install-scheduler.ps1")
      );
      printJson({
        ok: integrity,
        nodeVersion: process.version,
        dbPath: config.dbPath,
        siteId: config.siteId,
        siteUrl: config.siteUrl,
        enabled: config.enabled,
        mode: config.mode,
        availableModes: ["monitor", "assisted", "safe_auto"],
        schedulerScriptsReady: schedulerReady,
        integrations: snap.integrations,
      });
      return;
    }

    case "doctor": {
      const db = new AutopilotDatabase(config.dbPath);
      const integrity = db.checkIntegrity();
      const snap = getDashboardSummarySnapshot(db, config);
      db.close();
      printJson({
        nodeVersion: process.version,
        sqliteIntegrity: integrity,
        dbPath: config.dbPath,
        reportsDir: config.reportsDir,
        logsDir: config.logsDir,
        backupsDir: config.backupsDir,
        enabled: config.enabled,
        autoDeploy: config.autoDeploy,
        mode: config.mode,
        integrations: snap.integrations,
      });
      return;
    }

    case "status": {
      const db = new AutopilotDatabase(config.dbPath);
      const snap = getDashboardSummarySnapshot(db, config);
      const due = evaluateDueState(db, config);
      db.close();
      printJson({ snapshot: snap, schedule: due });
      return;
    }

    case "enable":
    case "disable":
    case "pause":
    case "resume": {
      const db = new AutopilotDatabase(config.dbPath);
      db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
      const now = new Date().toISOString();
      const upsert = db.db.prepare(`
        INSERT INTO automation_settings (site_id, key, value, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(site_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `);
      if (cmd === "enable") upsert.run(config.siteId, "enabled", "true", now);
      else if (cmd === "disable") upsert.run(config.siteId, "enabled", "false", now);
      else if (cmd === "pause") upsert.run(config.siteId, "paused", "true", now);
      else upsert.run(config.siteId, "paused", "false", now);

      const rows = db.db
        .prepare("SELECT key, value, updated_at FROM automation_settings WHERE site_id = ?")
        .all(config.siteId);
      db.close();
      printJson({ action: cmd, settings: rows });
      return;
    }

    case "dry-run": {
      const dryCfg = { ...config, dryRun: true, autoRepair: false, indexnowSubmit: false };
      const res = await runAutopilotCycle(dryCfg, { triggerSource: "cli-dry-run", maxPages });
      printJson(res);
      if (res.status !== "completed") process.exitCode = 1;
      return;
    }

    case "run": {
      const res = await runAutopilotCycle(config, { triggerSource: "cli-manual", maxPages });
      printJson(res);
      if (res.status !== "completed") process.exitCode = 1;
      return;
    }

    case "schedule": {
      const nowIdx = args.indexOf("--now");
      const nowMs = nowIdx >= 0 ? Date.parse(args[nowIdx + 1]) : Date.now();
      const db = new AutopilotDatabase(config.dbPath);
      db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
      const schedule = evaluateHybridSchedule(db, config, Number.isNaN(nowMs) ? Date.now() : nowMs);
      db.close();
      printJson(schedule);
      return;
    }

    case "due-check":
    case "run-due": {
      const nowIdx = args.indexOf("--now");
      const nowMs = nowIdx >= 0 ? Date.parse(args[nowIdx + 1]) : Date.now();
      const simMs = Number.isNaN(nowMs) ? Date.now() : nowMs;
      const isDryRun = args.includes("--dry-run") || config.dryRun;

      const db = new AutopilotDatabase(config.dbPath);
      db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
      const hybrid = evaluateHybridSchedule(db, config, simMs);
      db.close();

      if (cmd === "due-check" && !hybrid.anyDue) {
        printJson(hybrid);
        return;
      }
      if (!hybrid.anyDue) {
        printJson({ skipped: true, reason: hybrid.reason, dueGroups: [] });
        return;
      }

      const runCfg = isDryRun
        ? { ...config, dryRun: true, autoRepair: false, indexnowSubmit: false }
        : config;
      const res = await runAutopilotCycle(runCfg, {
        triggerSource: cmd === "run-due" ? "cli-run-due" : "scheduler-due-check",
        maxPages,
        dueGroups: hybrid.dueGroups,
        nowMs: simMs,
      });
      printJson(res);
      if (res.status !== "completed") process.exitCode = 1;
      return;
    }

    case "backup": {
      const db = new AutopilotDatabase(config.dbPath);
      const backupFile = db.backup(config.backupsDir, config.backupRetentionCount);
      db.close();
      printJson({ ok: true, backupFile });
      return;
    }

    case "sync": {
      const db = new AutopilotDatabase(config.dbPath);
      const snap = getDashboardSummarySnapshot(db, config);
      const intel = getIntelligenceDashboardSnapshot(db, config);
      const syncRes = await syncSnapshotToFirestore(db, config, snap, intel);
      db.close();
      printJson(syncRes);
      return;
    }

    case "logs": {
      if (!fs.existsSync(config.logsDir)) {
        console.log("No logs directory found yet.");
        return;
      }
      const files = fs
        .readdirSync(config.logsDir)
        .filter((f) => f.endsWith(".log"))
        .sort()
        .reverse();
      if (files.length === 0) {
        console.log("No log files found.");
        return;
      }
      const latest = path.join(config.logsDir, files[0]);
      console.log(`--- ${latest} ---`);
      console.log(fs.readFileSync(latest, "utf8"));
      return;
    }

    case "report": {
      const pointerPath = path.join(config.reportsDir, "latest-pointer.json");
      if (!fs.existsSync(pointerPath)) {
        console.log("No autopilot reports generated yet.");
        return;
      }
      const pointer = JSON.parse(fs.readFileSync(pointerPath, "utf8")) as { reportDir: string };
      const summaryMd = path.join(pointer.reportDir, "summary.md");
      if (fs.existsSync(summaryMd)) {
        console.log(fs.readFileSync(summaryMd, "utf8"));
      } else {
        printJson(pointer);
      }
      return;
    }

    case "test": {
      execFileSync(
        process.execPath,
        [
          "--no-warnings",
          "--experimental-strip-types",
          "--test",
          "automation/tests/autopilot.test.ts",
          "automation/tests/intelligence.test.ts",
          "automation/tests/e2e.test.ts",
          "automation/tests/hybrid-gemini.test.ts",
          "automation/tests/hybrid-scheduler.test.ts",
          "automation/tests/git-push.test.ts",
        ],
        { stdio: "inherit" }
      );
      return;
    }

    case "keywords":
    case "local":
    case "competitors":
    case "aeo":
    case "geo":
    case "content":
    case "links":
    case "opportunities":
    case "proposals":
    case "intelligence": {
      const targetFilter = args.includes("--url") ? args[args.indexOf("--url") + 1] : null;
      if (cmd === "geo") {
        printJson(await runGeoMonitoring(config));
        return;
      }
      const crawl = await crawlWebsite({ ...config, dryRun: true }, maxPages ?? 60);
      const filteredPages =
        targetFilter && targetFilter.startsWith("/")
          ? crawl.pages.filter((p) => p.path === targetFilter)
          : crawl.pages;

      if (cmd === "keywords") {
        printJson({
          opportunities: analyzeKeywordOpportunities([]),
          cannibalization: detectCannibalization(filteredPages, []),
        });
      } else if (cmd === "local") {
        printJson(analyzeLocalSeo(filteredPages));
      } else if (cmd === "competitors") {
        printJson(await runCompetitorIntelligence({ ...config, dryRun: true }, filteredPages));
      } else if (cmd === "aeo") {
        printJson(analyzeAeoReadiness(filteredPages));
      } else if (cmd === "content") {
        printJson(generateContentProposals(filteredPages, []));
      } else if (cmd === "links") {
        printJson(analyzeInternalLinking(filteredPages, config));
      } else if (cmd === "opportunities") {
        const aeo = analyzeAeoReadiness(filteredPages);
        const comp = await runCompetitorIntelligence({ ...config, dryRun: true }, filteredPages);
        printJson(discoverBlogOpportunities(filteredPages, [], comp.gaps, aeo));
      } else if (cmd === "proposals") {
        const db = new AutopilotDatabase(config.dbPath);
        const rows = db.db
          .prepare("SELECT target_url, reason, risk_classification, confidence, status, reject_reason FROM content_proposals WHERE site_id = ? ORDER BY id DESC LIMIT 50")
          .all(config.siteId);
        db.close();
        printJson(rows);
      } else {
        const db = new AutopilotDatabase(config.dbPath);
        const intelSnap = getIntelligenceDashboardSnapshot(db, config);
        db.close();
        printJson(intelSnap);
      }
      return;
    }

    case "notify-test": {
      const res = sendWindowsToastNotification(
        "TNWebz SEO Autopilot",
        "Test desktop notification from TNWebz SEO Autopilot.",
        { enabled: config.windowsNotifications, dryRun: false, forceTest: true }
      );
      printJson(res);
      return;
    }

    case "pending-changes":
    case "review": {
      const db = new AutopilotDatabase(config.dbPath);
      const pending = db.db
        .prepare("SELECT approval_id, target_url, change_category, reason, risk_level, status, created_at FROM pending_approvals WHERE site_id = ? ORDER BY created_at DESC LIMIT 50")
        .all(config.siteId);
      const proposals = db.db
        .prepare("SELECT target_url, reason, risk_classification, confidence, status, created_at FROM content_proposals WHERE site_id = ? ORDER BY id DESC LIMIT 50")
        .all(config.siteId);
      db.close();
      printJson({ pendingApprovals: pending, contentProposals: proposals });
      return;
    }

    case "git-status": {
      const db = new AutopilotDatabase(config.dbPath);
      const pushes = db.db
        .prepare("SELECT push_id, branch, prev_head, new_commit, commit_message, status, verification_status, created_at FROM git_push_history WHERE site_id = ? ORDER BY created_at DESC LIMIT 20")
        .all(config.siteId);
      const pausedRow = db.db
        .prepare("SELECT value FROM automation_settings WHERE site_id = ? AND key = 'auto_git_push_paused'")
        .get(config.siteId) as { value: string } | undefined;
      db.close();
      printJson({
        autoGitPush: config.autoGitPush,
        pausedAfterFailure: pausedRow?.value === "true",
        remote: config.gitRemote,
        branch: config.gitBranch,
        recentPushes: pushes,
      });
      return;
    }

    case "ai-usage":
    case "ai-status": {
      const db = new AutopilotDatabase(config.dbPath);
      const client = new AiProviderClient(config, db);
      const summary = client.getUsageSummary();
      const dbSizeBytes = db.getDbSizeBytes();
      db.close();
      printJson({
        ...summary,
        storage: {
          dbSizeBytes,
          dbSizeMb: Number((dbSizeBytes / (1024 * 1024)).toFixed(3)),
          budgetMb: 500,
        },
      });
      return;
    }

    case "ai-test": {
      const liveFlag = args.includes("--live-test");
      if (!liveFlag) {
        printJson({
          ok: false,
          skipped: true,
          reason: "Pass --live-test explicitly to run a minimal non-sensitive Gemini Free Tier connection test.",
        });
        return;
      }
      const db = new AutopilotDatabase(config.dbPath);
      const client = new AiProviderClient(config, db);
      const res = await client.generate(`aitest_${Date.now()}`, {
        purpose: "connection_test",
        systemPrompt: "Respond with JSON: {\"status\":\"ok\"}",
        userContent: "{\"ping\":true}",
        allowLiveTest: true,
      });
      db.close();
      printJson({
        ok: res.ok,
        provider: res.provider,
        model: res.model,
        cached: res.cached,
        tokensIn: res.tokensIn,
        tokensOut: res.tokensOut,
        reason: res.reason ?? null,
      });
      if (!res.ok) process.exitCode = 1;
      return;
    }

    default:
      console.error(`Unknown autopilot command: ${cmd}`);
      process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
