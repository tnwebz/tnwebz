import crypto from "node:crypto";
import type {
  AutopilotConfig,
  CrawledPage,
  DetectedIssue,
  IntegrationStatus,
  JobState,
  RepairProposal,
  TaskGroupName,
} from "../types.ts";
import {
  HYBRID_SCHEDULE_GROUPS,
  recordGroupAttempt,
  recordGroupFailure,
  recordGroupSuccess,
} from "../scheduler/due-check.ts";
import { AutopilotDatabase } from "../database/client.ts";
import { AutopilotLogger } from "../utils/logger.ts";
import { acquireExecutionLock, releaseExecutionLock } from "../utils/lock.ts";
import { nowUtcIso } from "../utils/time.ts";
import { crawlWebsite } from "../crawlers/site-crawler.ts";
import {
  analyzeCrawledPages,
  confirmTransientIssues,
  syncIssuesToDb,
  type DetectedChange,
  type PreviousPageSnapshot,
} from "../monitors/technical-seo.ts";
import {
  assignPriorityGroup,
  buildManualInspectionChecklist,
  selectInspectionQueue,
} from "../monitors/indexing-monitor.ts";
import { runPerformanceMonitor } from "../monitors/performance-monitor.ts";
import { generateRepairProposals } from "../repairs/repair-engine.ts";
import { runGscSync } from "../integrations/gsc.ts";
import { runGa4Sync } from "../integrations/ga4.ts";
import { runBingSync, submitIndexNowBatch } from "../integrations/bing.ts";
import { writeAutopilotReport } from "../reports/report-writer.ts";
import { runIntelligenceSuite } from "./intelligence-runner.ts";

export interface CycleResult {
  runId: string;
  status: "completed" | "failed" | "aborted";
  executedGroups: TaskGroupName[];
  reportDir: string | null;
  pagesCrawled: number;
  issuesCount: number;
  changesCount: number;
  proposalsCount: number;
  error?: string;
}

export async function runAutopilotCycle(
  config: AutopilotConfig,
  options: { triggerSource?: string; maxPages?: number; dueGroups?: TaskGroupName[]; nowMs?: number } = {}
): Promise<CycleResult> {
  const runId = `run_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const cycleStartMs = Date.now();
  const simNowMs = options.nowMs ?? Date.now();
  const activeGroups: TaskGroupName[] =
    options.dueGroups && options.dueGroups.length > 0
      ? options.dueGroups
      : HYBRID_SCHEDULE_GROUPS.map((g) => g.groupName);
  const hasGroup = (g: TaskGroupName) => activeGroups.includes(g);
  const startedAtUtc = nowUtcIso();
  const logger = new AutopilotLogger(config.logsDir, runId);

  const lock = acquireExecutionLock(config.lockFilePath, runId);
  if (!lock.acquired) {
    logger.warn(`Execution lock busy: ${lock.reason ?? "unknown"}`);
    return {
      runId,
      status: "aborted",
      executedGroups: [],
      reportDir: null,
      pagesCrawled: 0,
      issuesCount: 0,
      changesCount: 0,
      proposalsCount: 0,
      error: lock.reason ?? "Lock busy",
    };
  }

  let shuttingDown = false;
  const onSignal = (sig: string) => {
    shuttingDown = true;
    logger.warn(`Received ${sig}; attempting graceful shutdown.`);
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  const db = new AutopilotDatabase(config.dbPath);

  const recordJob = (jobName: string, state: JobState, details: string | null = null) => {
    const now = nowUtcIso();
    db.db
      .prepare(`
        INSERT INTO job_status (run_id, site_id, job_name, status, started_at, finished_at, error_message)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(run_id, job_name) DO UPDATE SET
          status = excluded.status,
          finished_at = excluded.finished_at,
          error_message = excluded.error_message
      `)
      .run(
        runId,
        config.siteId,
        jobName,
        state,
        now,
        state === "running" ? null : now,
        details
      );
  };

  try {
    db.ensureWebsite(config.siteId, config.siteUrl, "TNWebz");
    db.seedHistoricalBaseline(config.siteId);

    // Recover any interrupted runs from previous crashes
    const interrupted = db.db
      .prepare("SELECT run_id FROM execution_runs WHERE site_id = ? AND status = 'running'")
      .all(config.siteId) as { run_id: string }[];
    for (const row of interrupted) {
      db.db
        .prepare(
          "UPDATE execution_runs SET status = 'failed', finished_at = ?, error_summary = 'Recovered interrupted run' WHERE run_id = ?"
        )
        .run(nowUtcIso(), row.run_id);
      logger.warn(`Marked interrupted run ${row.run_id} as failed during crash recovery.`);
    }

    db.db
      .prepare(`
        INSERT INTO execution_runs (run_id, site_id, mode, dry_run, status, trigger_source, started_at)
        VALUES (?, ?, ?, ?, 'running', ?, ?)
      `)
      .run(
        runId,
        config.siteId,
        config.mode,
        config.dryRun ? 1 : 0,
        options.triggerSource ?? "manual",
        startedAtUtc
      );

    logger.info(`Starting run ${runId} for ${config.siteUrl} (mode=${config.mode}, dryRun=${config.dryRun}, groups=${activeGroups.join(",")})`);
    if (!config.dryRun) {
      for (const g of activeGroups) {
        recordGroupAttempt(db, config.siteId, g, simNowMs);
      }
    }

    // Load previous snapshots for change detection
    const prevRows = db.db
      .prepare(`
        SELECT s.url, s.status, s.content_fingerprint, s.metadata_fingerprint, s.links_fingerprint, s.schema_fingerprint
        FROM page_snapshots s
        INNER JOIN (
          SELECT url, MAX(id) AS max_id FROM page_snapshots WHERE site_id = ? GROUP BY url
        ) latest ON s.id = latest.max_id
      `)
      .all(config.siteId) as {
      url: string;
      status: number;
      content_fingerprint: string;
      metadata_fingerprint: string;
      links_fingerprint: string;
      schema_fingerprint: string;
    }[];

    const previousSnapshots = new Map<string, PreviousPageSnapshot>(
      prevRows.map((r) => [
        r.url,
        {
          url: r.url,
          status: r.status,
          contentFingerprint: r.content_fingerprint,
          metadataFingerprint: r.metadata_fingerprint,
          linksFingerprint: r.links_fingerprint,
          schemaFingerprint: r.schema_fingerprint,
        },
      ])
    );

    // 1. Crawl site
    recordJob("crawl_site", "running");
    const crawl = await crawlWebsite(config, options.maxPages ?? 150);
    const pages: CrawledPage[] = crawl.pages;
    recordJob("crawl_site", "completed", `Crawled ${pages.length} pages`);
    logger.info(`Crawled ${pages.length} pages (sitemap URLs: ${crawl.sitemapUrls.size})`);

    if (shuttingDown) throw new Error("Aborted by shutdown signal after crawl");

    // Persist inventory & snapshots
    const capturedAt = nowUtcIso();
    db.transaction(() => {
      const invStmt = db.db.prepare(`
        INSERT INTO page_inventory (site_id, url, path, priority_group, last_status, first_seen_at, last_seen_at, removed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
        ON CONFLICT(site_id, url) DO UPDATE SET
          priority_group = excluded.priority_group,
          last_status = excluded.last_status,
          last_seen_at = excluded.last_seen_at,
          removed_at = NULL
      `);
      const snapStmt = db.db.prepare(`
        INSERT OR REPLACE INTO page_snapshots (
          run_id, site_id, url, status, response_time_ms, canonical_url, title, meta_description,
          h1_count, content_length, content_fingerprint, metadata_fingerprint, links_fingerprint,
          schema_fingerprint, indexable, click_depth, captured_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const sdStmt = db.db.prepare(`
        INSERT INTO structured_data_checks (run_id, site_id, url, schema_types, node_count, valid, faq_mismatch, checked_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const p of pages) {
        const prio = assignPriorityGroup(p.path);
        invStmt.run(config.siteId, p.url, p.path, prio, p.status, capturedAt, capturedAt);
        snapStmt.run(
          runId,
          config.siteId,
          p.url,
          p.status,
          p.responseTimeMs,
          p.canonicalUrl,
          p.title,
          p.metaDescription,
          p.h1Count,
          p.contentLength,
          p.contentFingerprint,
          p.metadataFingerprint,
          p.linksFingerprint,
          p.schemaFingerprint,
          p.indexable ? 1 : 0,
          p.clickDepth,
          capturedAt
        );
        sdStmt.run(
          runId,
          config.siteId,
          p.url,
          JSON.stringify(p.schemaTypes),
          p.schemaTypes.length,
          p.faqMismatch ? 0 : 1,
          p.faqMismatch ? 1 : 0,
          capturedAt
        );
      }
    });

    // 2. Technical SEO analysis & change detection
    recordJob("technical_seo_audit", "running");
    const analysis = analyzeCrawledPages(
      pages,
      previousSnapshots,
      Array.from(crawl.sitemapUrls),
      config
    );
    const confirmedIssues: DetectedIssue[] = await confirmTransientIssues(
      analysis.issues,
      config.apiTimeoutMs
    );
    const changes: DetectedChange[] = analysis.changes;

    db.transaction(() => {
      const chStmt = db.db.prepare(`
        INSERT INTO website_changes (run_id, site_id, url, change_type, details, detected_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const ch of changes) {
        chStmt.run(runId, config.siteId, ch.url, ch.changeType, ch.details, capturedAt);
      }
    });

    const lifecycleSummary = syncIssuesToDb(db, config.siteId, confirmedIssues, capturedAt);
    recordJob(
      "technical_seo_audit",
      "completed",
      `issues=${confirmedIssues.length}, changes=${changes.length}`
    );
    logger.info(
      `Technical SEO audit: ${confirmedIssues.length} issues, ${changes.length} changes (opened=${lifecycleSummary.opened}, resolved=${lifecycleSummary.resolved})`
    );

    // 3. Indexing & GSC
    recordJob("indexing_and_gsc", "running");
    const prevCheckedRows = db.db
      .prepare("SELECT url, MAX(checked_at) AS last_checked FROM indexing_history WHERE site_id = ? GROUP BY url")
      .all(config.siteId) as { url: string; last_checked: string }[];
    const lastCheckedMap = new Map(prevCheckedRows.map((r) => [r.url, r.last_checked]));
    const inspectQueue = selectInspectionQueue(
      pages.map((p) => p.url),
      lastCheckedMap,
      20
    );
    const gsc = await runGscSync(config, inspectQueue);
    const inspectionChecklist = buildManualInspectionChecklist(pages);

    if (gsc.status === "CONFIGURED") {
      db.transaction(() => {
        const spStmt = db.db.prepare(`
          INSERT INTO search_performance (run_id, site_id, source, window_label, date_start, date_end, clicks, impressions, ctr, avg_position, is_baseline, recorded_at)
          VALUES (?, ?, 'gsc', ?, ?, ?, ?, ?, ?, ?, 0, ?)
        `);
        for (const w of gsc.windows) {
          spStmt.run(runId, config.siteId, w.windowLabel, w.dateStart, w.dateEnd, w.clicks, w.impressions, w.ctr, w.position, capturedAt);
        }
        const kwStmt = db.db.prepare(`
          INSERT INTO keyword_history (run_id, site_id, source, window_label, query, page_url, clicks, impressions, ctr, position, recorded_at)
          VALUES (?, ?, 'gsc', '28d', ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const q of gsc.queries) {
          kwStmt.run(runId, config.siteId, q.query, q.page, q.clicks, q.impressions, q.ctr, q.position, capturedAt);
        }
        const idxStmt = db.db.prepare(`
          INSERT INTO indexing_history (run_id, site_id, url, priority_group, verdict, coverage_state, google_canonical, user_canonical, last_crawl_time, checked_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const idx of gsc.inspections) {
          idxStmt.run(
            runId,
            config.siteId,
            idx.url,
            assignPriorityGroup(idx.url),
            idx.verdict,
            idx.coverageState,
            idx.googleCanonical,
            idx.userCanonical,
            idx.lastCrawlTime,
            capturedAt
          );
        }
      });
    }
    recordJob("indexing_and_gsc", "completed", `gsc=${gsc.status}`);

    // 4. GA4 Analytics
    recordJob("ga4_analytics", "running");
    const ga4 = await runGa4Sync(config);
    if (ga4.status === "CONFIGURED" && ga4.summary) {
      db.transaction(() => {
        db.db
          .prepare(`
            INSERT INTO analytics_metrics (run_id, site_id, window_label, active_users, sessions, organic_sessions, engagement_rate, avg_engagement_sec, recorded_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            runId,
            config.siteId,
            ga4.summary!.windowLabel,
            ga4.summary!.activeUsers,
            ga4.summary!.sessions,
            ga4.summary!.organicSessions,
            ga4.summary!.engagementRate,
            ga4.summary!.averageSessionDurationSec,
            capturedAt
          );
        const convStmt = db.db.prepare(`
          INSERT INTO conversion_metrics (run_id, site_id, window_label, event_name, event_count, recorded_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const c of ga4.conversions) {
          convStmt.run(runId, config.siteId, ga4.summary!.windowLabel, c.eventName, c.eventCount, capturedAt);
        }
      });
    }
    recordJob("ga4_analytics", "completed", `ga4=${ga4.status}`);

    // 5. Bing & IndexNow
    recordJob("bing_and_indexnow", "running");
    const bing = await runBingSync(config);
    const changedUrls = changes
      .filter((c) => c.changeType === "NEW_PAGE" || c.changeType === "CONTENT_CHANGED")
      .map((c) => c.url);
    const pageFpByUrl = new Map(pages.map((p) => [p.url, p.contentFingerprint]));
    const indexNowRes = await submitIndexNowBatch(config, changedUrls);
    if (indexNowRes.submittedCount > 0) {
      db.transaction(() => {
        const inStmt = db.db.prepare(`
          INSERT INTO indexnow_submissions (run_id, site_id, url, content_fingerprint, dry_run, http_status, status, submitted_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const u of changedUrls) {
          inStmt.run(
            runId,
            config.siteId,
            u,
            pageFpByUrl.get(u) ?? "",
            indexNowRes.dryRun ? 1 : 0,
            indexNowRes.httpStatus,
            indexNowRes.status,
            capturedAt
          );
        }
      });
    }
    recordJob("bing_and_indexnow", "completed", `bing=${bing.status}`);

    // 6. Performance monitor
    recordJob("performance_monitor", "running");
    const lastPsiRow = db.db
      .prepare(
        "SELECT MAX(recorded_at) AS last_at FROM page_performance WHERE site_id = ? AND source = 'psi_lab'"
      )
      .get(config.siteId) as { last_at: string | null } | undefined;
    const perf = await runPerformanceMonitor(config, pages, lastPsiRow?.last_at ?? null);
    db.transaction(() => {
      const perfStmt = db.db.prepare(`
        INSERT INTO page_performance (run_id, site_id, url, strategy, source, lcp_ms, cls, tbt_ms, fcp_ms, speed_index_ms, accessibility_score, js_transfer_kb, recorded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of perf.samples) {
        perfStmt.run(
          runId,
          config.siteId,
          s.url,
          s.strategy,
          s.source,
          s.lcpMs,
          s.cls,
          s.tbtMs,
          s.fcpMs,
          s.speedIndexMs,
          s.accessibilityScore,
          s.jsTransferKb,
          capturedAt
        );
      }
    });
    recordJob("performance_monitor", "completed", perf.note);

    // 7. Repair proposals
    recordJob("repair_proposals", "running");
    const proposals: RepairProposal[] = generateRepairProposals(confirmedIssues, config);
    db.transaction(() => {
      const repStmt = db.db.prepare(`
        INSERT INTO seo_repairs (run_id, site_id, rule_id, url, target_file, risk_classification, status, patch_preview, rollback_instructions, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const prop of proposals) {
        repStmt.run(
          runId,
          config.siteId,
          prop.ruleId,
          prop.url,
          prop.targetFile,
          prop.riskClassification,
          prop.status,
          prop.patchPreview,
          prop.rollbackInstructions,
          capturedAt
        );
      }
    });
    recordJob("repair_proposals", "completed", `proposals=${proposals.length}`);

    // 7b. Phase 12.2 / 12.4 Intelligence Suite (Gemini only when 72h hybrid_ai_optimization is active)
    recordJob("intelligence_analysis", "running");
    const intelligence = await runIntelligenceSuite(
      runId,
      config,
      db,
      pages,
      confirmedIssues,
      (gsc.queries ?? []).map((q) => ({
        query: q.query,
        page: q.page,
        clicks: q.clicks,
        impressions: q.impressions,
        ctr: q.ctr,
        position: q.position,
      })),
      { allowHybridAi: hasGroup("hybrid_ai_optimization") }
    );
    recordJob(
      "intelligence_analysis",
      "completed",
      `kw=${intelligence.keywordOpportunities.length}, aeo=${intelligence.aeoQuestions.length}, links=${intelligence.internalLinks.length}`
    );

    // 8. Report & backup
    recordJob("report_and_backup", "running");
    const integrations: Record<string, IntegrationStatus> = {
      gsc: gsc.status,
      ga4: ga4.status,
      bing: bing.status,
      indexnow: config.indexnowKey ? "CONFIGURED" : "UNCONFIGURED",
      psi: config.psiApiKey ? "CONFIGURED" : "UNCONFIGURED",
    };
    const finishedAtUtc = nowUtcIso();
    const reportDir = writeAutopilotReport({
      runId,
      config,
      startedAtUtc,
      finishedAtUtc,
      pages,
      issues: confirmedIssues,
      changes,
      proposals,
      inspectionChecklist,
      gsc,
      ga4,
      bing,
      performance: perf.samples,
      logLines: logger.getLines(),
      integrations,
      intelligence,
    });

    db.backup(config.backupsDir, config.backupRetentionCount);
    db.pruneOldHistory(365);
    AutopilotLogger.rotateLogs(config.logsDir, config.logRetentionDays);

    db.db
      .prepare("UPDATE execution_runs SET status = 'completed', finished_at = ? WHERE run_id = ?")
      .run(finishedAtUtc, runId);
    if (!config.dryRun) {
      const dur = Date.now() - cycleStartMs;
      for (const g of activeGroups) {
        recordGroupSuccess(db, config.siteId, g, dur, simNowMs);
      }
    }
    recordJob("report_and_backup", "completed", reportDir);
    logger.info(`Completed run ${runId}; report written to ${reportDir}`);

    return {
      runId,
      status: "completed",
      executedGroups: activeGroups,
      reportDir,
      pagesCrawled: pages.length,
      issuesCount: confirmedIssues.length,
      changesCount: changes.length,
      proposalsCount: proposals.length,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error(`Run ${runId} failed: ${msg}`);
    try {
      db.db
        .prepare("UPDATE execution_runs SET status = 'failed', finished_at = ?, error_summary = ? WHERE run_id = ?")
        .run(nowUtcIso(), msg, runId);
      if (!config.dryRun) {
        const dur = Date.now() - cycleStartMs;
        for (const g of activeGroups) {
          recordGroupFailure(db, config.siteId, g, msg, dur, simNowMs);
        }
      }
    } catch {
      // ignore DB error during failure cleanup
    }
    return {
      runId,
      status: "failed",
      executedGroups: activeGroups,
      reportDir: null,
      pagesCrawled: 0,
      issuesCount: 0,
      changesCount: 0,
      proposalsCount: 0,
      error: msg,
    };
  } finally {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    db.close();
    releaseExecutionLock(config.lockFilePath, runId);
  }
}
