import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadAutopilotConfig } from "./config/env.ts";
import { AutopilotDatabase } from "./database/client.ts";
import { runAutopilotCycle } from "./core/orchestrator.ts";
import { evaluateDueState, evaluateHybridSchedule } from "./scheduler/due-check.ts";
import { sendWindowsToastNotification } from "./notifications/notifier.ts";
import { runDesktopOAuthLogin } from "./integrations/google-auth.ts";
import {
  fetchSitemapUrlsForInspection,
  inspectUrlsBatch,
  normalizeMainDomainUrl,
  runGscSync,
  verifyGscPropertyAccess,
} from "./integrations/gsc.ts";
import { assignPriorityGroup } from "./monitors/indexing-monitor.ts";
import { runSinglePsiCheck } from "./monitors/performance-monitor.ts";
import { filterEligibleIndexNowUrls, runBingSync, submitIndexNowBatch } from "./integrations/bing.ts";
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
          "automation/tests/google-oauth.test.ts",
          "automation/tests/indexnow.test.ts",
          "automation/tests/self-correcting.test.ts",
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

    case "google-login": {
      const jsonIdx = args.indexOf("--json");
      const sourceJsonPath = jsonIdx >= 0 ? args[jsonIdx + 1] : undefined;
      const loginRes = await runDesktopOAuthLogin({ sourceJsonPath });
      const propCheck = await verifyGscPropertyAccess(config);
      printJson({
        ...loginRes,
        gscProperty: config.gscPropertyUrl,
        propertyVerified: propCheck.ok,
        permissionLevel: propCheck.permissionLevel ?? null,
        propertyReason: propCheck.reason ?? null,
      });
      if (!propCheck.ok) process.exitCode = 1;
      return;
    }

    case "gsc-test": {
      const propCheck = await verifyGscPropertyAccess(config);
      if (!propCheck.ok) {
        printJson({ ok: false, property: config.gscPropertyUrl, reason: propCheck.reason });
        process.exitCode = 1;
        return;
      }

      const db = new AutopilotDatabase(config.dbPath);
      db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
      db.seedHistoricalBaseline(config.siteId);
      db.reclassifyPreDeploymentBaseline(config.siteId);

      const sitemapUrls = await fetchSitemapUrlsForInspection(config.siteUrl, config.apiTimeoutMs);
      const alreadyInspectedRows = db.db
        .prepare("SELECT DISTINCT url FROM indexing_history WHERE site_id = ?")
        .all(config.siteId) as { url: string }[];
      const alreadyInspected = new Set(
        alreadyInspectedRows.map((r) => normalizeMainDomainUrl(r.url)).filter((u): u is string => u !== null)
      );
      const toInspect = args.includes("--force")
        ? sitemapUrls
        : sitemapUrls.filter((u) => !alreadyInspected.has(u));

      const newInspections =
        toInspect.length > 0 ? await inspectUrlsBatch(config, toInspect, 60) : [];

      const gscRes = await runGscSync(config, [], { maxInspect: 0 });
      const last28 = gscRes.windows.find((w) => w.windowLabel === "last_28d");
      const last90 = gscRes.windows.find((w) => w.windowLabel === "last_90d");

      const nowIso = new Date().toISOString();
      if (last28) {
        db.recordPreDeploymentBaseline(
          config.siteId,
          last28.startDate,
          last28.endDate,
          last28.clicks,
          last28.impressions,
          last28.ctr,
          last28.position
        );
      }

      if (newInspections.length > 0) {
        db.transaction(() => {
          const stmt = db.db.prepare(
            `INSERT INTO indexing_history (run_id, site_id, url, priority_group, verdict, coverage_state, google_canonical, user_canonical, last_crawl_time, checked_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          );
          for (const idx of newInspections) {
            stmt.run(
              "gsc-test-reconcile-54",
              config.siteId,
              idx.url,
              assignPriorityGroup(idx.url),
              idx.verdict,
              idx.coverageState,
              idx.googleCanonical,
              idx.userCanonical,
              idx.lastCrawlTime,
              nowIso
            );
          }
        });
      }

      const storedIdx = db.db
        .prepare(
          `SELECT url, verdict, coverage_state FROM indexing_history
           WHERE site_id = ? AND id IN (SELECT MAX(id) FROM indexing_history WHERE site_id = ? GROUP BY url)`
        )
        .all(config.siteId, config.siteId) as { url: string; verdict: string; coverage_state: string }[];

      const sitemapSet = new Set(sitemapUrls);
      const reconciled = storedIdx.filter((r) => {
        const norm = normalizeMainDomainUrl(r.url);
        return norm !== null && sitemapSet.has(norm);
      });

      const indexedUrls = reconciled.filter((r) => r.verdict === "PASS").map((r) => r.url).sort();
      const unindexedCount = reconciled.filter((r) => r.verdict === "NEUTRAL" || r.verdict === "FAIL").length;
      const unknownCount = reconciled.filter((r) => r.verdict === "UNKNOWN").length;
      const failedCount = reconciled.filter((r) => r.verdict === "FAILED").length;

      // Provisional deployment first full reporting day
      const firstFullDay = "2026-12-30";
      const finalizedEndDate = last28?.endDate ?? "2026-12-26";
      const daysSinceDeploy = Math.floor(
        (Date.parse(finalizedEndDate) - Date.parse(firstFullDay)) / (86400 * 1000)
      );
      const comparisonStatus = (targetDays: number) =>
        daysSinceDeploy >= targetDays ? "READY" : "INSUFFICIENT_FINALIZED_DATA";

      db.close();

      printJson({
        ok: gscRes.status === "CONFIGURED",
        property: config.gscPropertyUrl,
        permissionLevel: propCheck.permissionLevel,
        sitemapUrlCount: sitemapUrls.length,
        reconciledCount: reconciled.length,
        newlyInspectedCount: newInspections.length,
        newlyInspectedUrls: newInspections.map((i) => ({ url: i.url, verdict: i.verdict, coverageState: i.coverageState })),
        indexedCount: indexedUrls.length,
        unindexedCount,
        unknownCount,
        failedCount,
        indexedUrls,
        preDeployment28dBaseline: last28
          ? {
              label: "pre_deployment_28d_baseline",
              startDate: last28.startDate,
              endDate: last28.endDate,
              clicks: last28.clicks,
              impressions: last28.impressions,
              ctr: last28.ctr,
              position: last28.position,
            }
          : null,
        postDeploymentComparisons: {
          provisionalFirstFullDay: firstFullDay,
          finalizedDataThrough: finalizedEndDate,
          days7: comparisonStatus(7),
          days14: comparisonStatus(14),
          days28: comparisonStatus(28),
        },
        last90DaysAggregate: last90
          ? {
              startDate: last90.startDate,
              endDate: last90.endDate,
              clicks: last90.clicks,
              impressions: last90.impressions,
              ctr: last90.ctr,
              position: last90.position,
            }
          : null,
        reason: gscRes.reason ?? null,
      });
      if (gscRes.status !== "CONFIGURED") process.exitCode = 1;
      return;
    }

    case "psi-test": {
      const targetUrl = `${config.siteUrl.replace(/\/+$/, "")}/`;
      const mobile = await runSinglePsiCheck(targetUrl, "mobile", config.psiApiKey, config.apiTimeoutMs);
      const desktop = await runSinglePsiCheck(targetUrl, "desktop", config.psiApiKey, config.apiTimeoutMs);

      const db = new AutopilotDatabase(config.dbPath);
      db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
      const nowIso = new Date().toISOString();
      for (const r of [mobile, desktop]) {
        if (!r.ok) continue;
        db.db
          .prepare(
            `INSERT INTO page_performance (run_id, site_id, url, strategy, source, lcp_ms, cls, tbt_ms, fcp_ms, speed_index_ms, accessibility_score, js_transfer_kb, recorded_at)
             VALUES (?, ?, ?, ?, 'psi_lab', ?, ?, ?, ?, ?, ?, NULL, ?)`
          )
          .run(
            "psi-test-live",
            config.siteId,
            r.url,
            r.strategy,
            r.labMetrics.lcpMs,
            r.labMetrics.cls,
            r.labMetrics.tbtMs,
            r.labMetrics.fcpMs,
            r.labMetrics.speedIndexMs,
            r.scores.accessibility !== null ? r.scores.accessibility / 100 : null,
            nowIso
          );
      }
      db.close();

      printJson({
        ok: mobile.ok && desktop.ok,
        url: targetUrl,
        mobile,
        desktop,
      });
      if (!mobile.ok || !desktop.ok) process.exitCode = 1;
      return;
    }

    case "bing-test": {
      const bingRes = await runBingSync(config);
      if (bingRes.status === "CONFIGURED") {
        const db = new AutopilotDatabase(config.dbPath);
        db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
        const nowIso = new Date().toISOString();
        const today = nowIso.slice(0, 10);
        db.transaction(() => {
          db.db
            .prepare(
              `INSERT INTO search_performance (run_id, site_id, source, window_label, date_start, date_end, clicks, impressions, ctr, avg_position, is_baseline, recorded_at)
               VALUES (?, ?, 'bing', 'bing_all_available', ?, ?, ?, ?, ?, NULL, 0, ?)`
            )
            .run(
              "bing-test-live",
              config.siteId,
              today,
              today,
              bingRes.totalClicks,
              bingRes.totalImpressions,
              bingRes.ctr,
              nowIso
            );
          const kwStmt = db.db.prepare(
            `INSERT INTO keyword_history (run_id, site_id, source, window_label, query, page_url, clicks, impressions, ctr, position, recorded_at)
             VALUES (?, ?, 'bing', 'bing_all_available', ?, NULL, ?, ?, ?, ?, ?)`
          );
          for (const q of bingRes.topQueries) {
            kwStmt.run(
              "bing-test-live",
              config.siteId,
              q.query,
              q.clicks,
              q.impressions,
              q.ctr,
              q.avgImpressionPosition,
              nowIso
            );
          }
        });
        db.close();
      }
      printJson(bingRes);
      if (bingRes.status !== "CONFIGURED") process.exitCode = 1;
      return;
    }

    case "indexnow-test": {
      const key = config.indexnowKey;
      const keyValidFormat = /^[a-zA-Z0-9-]{8,128}$/.test(key);
      const distinctFromBing = Boolean(key) && key !== config.bingApiKey;
      const localKeyPath = path.resolve(process.cwd(), "public", `${key}.txt`);
      const localFileExists = Boolean(key) && fs.existsSync(localKeyPath);
      const localFileMatches =
        localFileExists && fs.readFileSync(localKeyPath, "utf8") === key;

      const sitemapUrls = await fetchSitemapUrlsForInspection(config.siteUrl, config.apiTimeoutMs);
      const db = new AutopilotDatabase(config.dbPath);
      db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
      const filtered = filterEligibleIndexNowUrls(
        db,
        config.siteId,
        sitemapUrls.map((url) => ({ url, contentFingerprint: "sitemap_check" }))
      );
      db.close();

      const dryRes = await submitIndexNowBatch(
        { ...config, dryRun: true, indexnowSubmit: false },
        filtered.eligible.map((e) => e.url)
      );

      printJson({
        ok: keyValidFormat && distinctFromBing && localFileMatches,
        keyConfigured: Boolean(key),
        keyValidFormat,
        distinctFromBingKey: distinctFromBing,
        localVerificationFileExists: localFileExists,
        localVerificationFileMatches: localFileMatches,
        liveSubmissionEnabled: config.indexnowSubmit,
        sitemapUrlCount: sitemapUrls.length,
        eligibleCount: filtered.eligible.length,
        skippedDuplicateCount: filtered.skippedDuplicate,
        skippedIneligibleCount: filtered.skippedIneligible,
        dryRunSubmission: dryRes,
        note: "Live submission disabled until public/<INDEXNOW_KEY>.txt is deployed and publicly accessible.",
      });
      if (!keyValidFormat || !distinctFromBing || !localFileMatches) process.exitCode = 1;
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
