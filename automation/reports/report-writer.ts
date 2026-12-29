import fs from "node:fs";
import path from "node:path";
import type {
  AutopilotConfig,
  CrawledPage,
  DashboardSummarySnapshot,
  DetectedIssue,
  IntegrationStatus,
  IntelligenceDashboardSnapshot,
  RepairProposal,
  Severity,
} from "../types.ts";
import type { IntelligenceBundle } from "../core/intelligence-runner.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import type { DetectedChange } from "../monitors/technical-seo.ts";
import type { ManualInspectionChecklistItem } from "../monitors/indexing-monitor.ts";
import type { PerformanceSample } from "../monitors/performance-monitor.ts";
import type { GscSyncResult } from "../integrations/gsc.ts";
import type { Ga4SyncResult } from "../integrations/ga4.ts";
import type { BingSyncResult } from "../integrations/bing.ts";
import { addHoursIso, formatIst, istDateFolder, nowUtcIso } from "../utils/time.ts";
import { writeHtmlSummaryReport } from "./scheduled-reports.ts";
import { AiProviderClient } from "../integrations/ai-provider.ts";
import { HYBRID_SCHEDULE_GROUPS } from "../scheduler/due-check.ts";
import { hasDesktopOAuthConfigured } from "../integrations/google-auth.ts";

function csvCell(val: string | number | boolean | null | undefined): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  return [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n") + "\n";
}

export interface ReportBundleInput {
  runId: string;
  config: AutopilotConfig;
  startedAtUtc: string;
  finishedAtUtc: string;
  pages: CrawledPage[];
  issues: DetectedIssue[];
  changes: DetectedChange[];
  proposals: RepairProposal[];
  inspectionChecklist: ManualInspectionChecklistItem[];
  gsc: GscSyncResult;
  ga4: Ga4SyncResult;
  bing: BingSyncResult;
  performance: PerformanceSample[];
  logLines: string[];
  integrations: Record<string, IntegrationStatus>;
  intelligence?: IntelligenceBundle;
}

export function writeAutopilotReport(input: ReportBundleInput): string {
  const dateFolder = istDateFolder();
  const outDir = path.join(input.config.reportsDir, dateFolder, input.runId);
  fs.mkdirSync(outDir, { recursive: true });

  const severityCounts: Record<Severity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };
  for (const i of input.issues) {
    severityCounts[i.severity] = (severityCounts[i.severity] ?? 0) + 1;
  }

  const summaryJson = {
    runId: input.runId,
    siteId: input.config.siteId,
    siteUrl: input.config.siteUrl,
    mode: input.config.mode,
    dryRun: input.config.dryRun,
    startedAtUtc: input.startedAtUtc,
    startedAtIst: formatIst(new Date(input.startedAtUtc)),
    finishedAtUtc: input.finishedAtUtc,
    finishedAtIst: formatIst(new Date(input.finishedAtUtc)),
    pagesCrawled: input.pages.length,
    issuesBySeverity: severityCounts,
    changesDetected: input.changes.length,
    repairProposals: input.proposals.length,
    integrations: input.integrations,
    gscStatus: input.gsc.status,
    ga4Status: input.ga4.status,
    bingStatus: input.bing.status,
  };

  fs.writeFileSync(path.join(outDir, "summary.json"), JSON.stringify(summaryJson, null, 2), "utf8");

  const summaryMd = [
    `# TNWebz SEO Autopilot Report — ${input.runId}`,
    "",
    `- **Site:** ${input.config.siteUrl} (${input.config.siteId})`,
    `- **Mode:** ${input.config.mode} (dryRun=${input.config.dryRun})`,
    `- **Started (IST):** ${summaryJson.startedAtIst}`,
    `- **Finished (IST):** ${summaryJson.finishedAtIst}`,
    `- **Pages Crawled:** ${input.pages.length}`,
    `- **Issues Detected:** CRITICAL=${severityCounts.CRITICAL}, HIGH=${severityCounts.HIGH}, MEDIUM=${severityCounts.MEDIUM}, LOW=${severityCounts.LOW}`,
    `- **Page Changes:** ${input.changes.length}`,
    `- **Repair Proposals:** ${input.proposals.length}`,
    "",
    "## Integrations",
    ...Object.entries(input.integrations).map(([k, v]) => `- **${k}:** ${v}`),
    "",
    "## Next Actions",
    input.gsc.status !== "CONFIGURED"
      ? "- Configure Google Service Account credentials to enable automated GSC Search Analytics and URL Inspection."
      : "- Review GSC search performance and indexing status in `search-performance.csv` and `indexing-status.csv`.",
    input.issues.length > 0
      ? "- Inspect `seo-issues.csv` and `repair-proposals.json` for prioritized fixes."
      : "- No technical SEO issues detected in this run.",
    "",
  ].join("\n");

  fs.writeFileSync(path.join(outDir, "summary.md"), summaryMd, "utf8");

  fs.writeFileSync(
    path.join(outDir, "seo-issues.csv"),
    toCsv(
      ["ruleId", "severity", "status", "url", "title", "description", "evidence"],
      input.issues.map((i) => [i.ruleId, i.severity, i.status, i.url, i.title, i.description, i.evidence])
    ),
    "utf8"
  );

  fs.writeFileSync(
    path.join(outDir, "indexing-status.csv"),
    toCsv(
      ["priority", "url", "inSitemap", "indexable", "action"],
      input.inspectionChecklist.map((c) => [c.priority, c.url, c.inSitemap, c.indexable, c.action])
    ),
    "utf8"
  );

  fs.writeFileSync(
    path.join(outDir, "search-performance.csv"),
    toCsv(
      ["window", "dateStart", "dateEnd", "clicks", "impressions", "ctr", "position"],
      input.gsc.windows.map((w) => [
        w.windowLabel,
        w.startDate,
        w.endDate,
        w.clicks,
        w.impressions,
        w.ctr,
        w.position,
      ])
    ),
    "utf8"
  );

  fs.writeFileSync(
    path.join(outDir, "page-changes.csv"),
    toCsv(
      ["url", "changeType", "details"],
      input.changes.map((c) => [c.url, c.changeType, c.details])
    ),
    "utf8"
  );

  fs.writeFileSync(
    path.join(outDir, "repair-proposals.json"),
    JSON.stringify(input.proposals, null, 2),
    "utf8"
  );

  fs.writeFileSync(path.join(outDir, "execution.log"), input.logLines.join("\n") + "\n", "utf8");
  writeHtmlSummaryReport(outDir, input.runId, input.config.siteUrl, input.pages, input.issues, input.intelligence);

  if (input.intelligence) {
    const intel = input.intelligence;
    fs.writeFileSync(
      path.join(outDir, "keyword-opportunities.csv"),
      toCsv(
        ["query", "landingPage", "category", "score", "confidence", "impressions", "clicks", "ctr", "position", "isGeo", "location"],
        intel.keywordOpportunities.map((k) => [
          k.query, k.landingPage, k.category, k.opportunityScore, k.confidence,
          k.impressions, k.clicks, k.ctr, k.position, k.isGeographicKeyword, k.detectedLocation,
        ])
      ),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "keyword-cannibalization.csv"),
      toCsv(
        ["queryOrTopic", "overlapType", "severity", "similarityScore", "legitimateMulti", "competingUrls", "recommendation"],
        intel.cannibalization.map((c) => [
          c.queryOrTopic, c.overlapType, c.severity, c.similarityScore, c.legitimateMultiVisibility, c.competingUrls.join(" | "), c.recommendation,
        ])
      ),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "location-performance.csv"),
      toCsv(
        ["cityName", "url", "priorityMarket", "completeness", "indexingStatus", "impressions", "clicks", "avgPosition", "recommendation"],
        intel.locations.map((l) => [
          l.cityName, l.url, l.isPriorityMarket, l.contentCompletenessScore, l.indexingStatus, l.impressions, l.clicks, l.avgPosition, l.recommendation,
        ])
      ),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "competitor-gaps.md"),
      [
        `# Competitor Intelligence & Gaps (${input.runId})`,
        "",
        ...intel.competitorGaps.map(
          (g) => `- **[${g.gapType}] (${g.category})** ${g.topic} — ${g.recommendation}`
        ),
        "",
      ].join("\n"),
      "utf8"
    );
    fs.writeFileSync(path.join(outDir, "aeo-opportunities.json"), JSON.stringify(intel.aeoQuestions, null, 2), "utf8");
    fs.writeFileSync(
      path.join(outDir, "geo-visibility.json"),
      JSON.stringify({ metrics: intel.geoMetrics, observations: intel.geoObservations }, null, 2),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "brand-monitoring.csv"),
      toCsv(
        ["surface", "url", "issueType", "severity", "details"],
        intel.brandFindings.map((b) => [b.surface, b.url, b.issueType, b.severity, b.details])
      ),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "content-opportunities.csv"),
      toCsv(
        ["targetUrl", "reason", "risk", "confidence", "status", "rejectReason"],
        intel.contentProposals.map((p) => [p.targetUrl, p.reason, p.riskClassification, p.confidence, p.status, p.rejectReason ?? ""])
      ),
      "utf8"
    );
    fs.writeFileSync(path.join(outDir, "article-briefs.json"), JSON.stringify(intel.articleBriefs, null, 2), "utf8");
    fs.writeFileSync(path.join(outDir, "internal-link-suggestions.json"), JSON.stringify(intel.internalLinks, null, 2), "utf8");
    fs.writeFileSync(path.join(outDir, "optimization-proposals.json"), JSON.stringify(intel.decisions, null, 2), "utf8");
    fs.writeFileSync(
      path.join(outDir, "optimization-history.csv"),
      toCsv(
        ["url", "changeCategory", "changedAt", "evalWindowDays", "outcome", "rollbackRecommended"],
        intel.optimizationHistory.map((h) => [h.url, h.changeCategory, h.changedAt, h.evalWindowDays, h.outcome, h.rollbackRecommended])
      ),
      "utf8"
    );
    fs.writeFileSync(path.join(outDir, "ai-usage.json"), JSON.stringify(intel.aiUsage, null, 2), "utf8");
    fs.writeFileSync(
      path.join(outDir, "hybrid-ai-suggestions.json"),
      JSON.stringify(intel.hybridAiSuggestions, null, 2),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "schedule-overview.json"),
      JSON.stringify(
        HYBRID_SCHEDULE_GROUPS.map((g) => ({
          groupName: g.groupName,
          label: g.label,
          frequencyLabel: g.frequencyLabel,
          intervalHours: g.intervalHours,
        })),
        null,
        2
      ),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "git-status.json"),
      JSON.stringify(
        {
          autoGitPush: input.config.autoGitPush,
          remote: input.config.gitRemote,
          branch: input.config.gitBranch,
          windowsNotifications: input.config.windowsNotifications,
        },
        null,
        2
      ),
      "utf8"
    );
    fs.writeFileSync(
      path.join(outDir, "intelligence-summary.md"),
      [
        `# TNWebz SEO Intelligence Summary — ${input.runId}`,
        "",
        `- **Keyword Opportunities:** ${intel.keywordOpportunities.length}`,
        `- **Cannibalization Findings:** ${intel.cannibalization.length}`,
        `- **Location Pages Audited:** ${intel.locations.length}`,
        `- **AEO Questions Checked:** ${intel.aeoQuestions.length} (issues: ${intel.aeoQuestions.filter((a) => a.issueType !== "OK").length})`,
        `- **GEO Completed Observations:** ${intel.geoMetrics.completedObservations}`,
        `- **Content Proposals:** ${intel.contentProposals.length}`,
        `- **Internal Link Suggestions:** ${intel.internalLinks.length}`,
        `- **Article Briefs (draft):** ${intel.articleBriefs.length}`,
        `- **AI Provider:** ${intel.aiUsage.provider} (cycle requests: ${intel.aiUsage.requestsThisCycle}, daily spend: $${intel.aiUsage.dailySpendUsd})`,
        "",
        "## Top Decisions",
        ...intel.decisions.slice(0, 15).map((d) => `- **[${d.priority}] ${d.decision}** (${d.category}) ${d.url} — ${d.reason}`),
        "",
      ].join("\n"),
      "utf8"
    );
  }

  // Also update reports/autopilot/latest-pointer.json for quick lookup
  fs.mkdirSync(input.config.reportsDir, { recursive: true });
  fs.writeFileSync(
    path.join(input.config.reportsDir, "latest-pointer.json"),
    JSON.stringify({ runId: input.runId, reportDir: outDir, generatedAtUtc: nowUtcIso() }, null, 2),
    "utf8"
  );

  return outDir;
}

export function getDashboardSummarySnapshot(
  db: AutopilotDatabase,
  config: AutopilotConfig
): DashboardSummarySnapshot {
  const lastRun = db.db
    .prepare(
      "SELECT run_id, status, finished_at FROM execution_runs WHERE site_id = ? ORDER BY started_at DESC LIMIT 1"
    )
    .get(config.siteId) as { run_id: string; status: string; finished_at: string | null } | undefined;

  const lastSuccess = db.db
    .prepare(
      "SELECT finished_at FROM execution_runs WHERE site_id = ? AND status = 'completed' AND dry_run = 0 ORDER BY finished_at DESC LIMIT 1"
    )
    .get(config.siteId) as { finished_at: string } | undefined;

  const pageCountRow = db.db
    .prepare(
      "SELECT COUNT(DISTINCT url) AS cnt FROM page_inventory WHERE site_id = ? AND removed_at IS NULL AND url LIKE ?"
    )
    .get(config.siteId, `${config.siteUrl}%`) as { cnt: number };

  const issueRows = db.db
    .prepare(
      "SELECT severity, COUNT(*) AS cnt FROM seo_issues WHERE site_id = ? AND status != 'RESOLVED' GROUP BY severity"
    )
    .all(config.siteId) as { severity: Severity; cnt: number }[];

  const openIssuesBySeverity: Record<Severity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };
  for (const r of issueRows) {
    openIssuesBySeverity[r.severity] = r.cnt;
  }

  const lastSuccessUtc = lastSuccess?.finished_at ?? null;
  const earliestGroupRow = db.db
    .prepare(
      `SELECT next_due_at FROM scheduled_jobs
       WHERE site_id = ? AND paused = 0 AND next_due_at IS NOT NULL
       ORDER BY next_due_at ASC LIMIT 1`
    )
    .get(config.siteId) as { next_due_at: string } | undefined;

  const nextDueAtUtc =
    earliestGroupRow?.next_due_at ??
    (lastSuccessUtc ? addHoursIso(lastSuccessUtc, config.intervalHours) : null);

  return {
    siteId: config.siteId,
    siteUrl: config.siteUrl,
    lastRunId: lastRun?.run_id ?? null,
    lastRunStatus: lastRun?.status ?? null,
    lastSuccessfulRunAtUtc: lastSuccessUtc,
    lastSuccessfulRunAtIst: lastSuccessUtc ? formatIst(new Date(lastSuccessUtc)) : null,
    nextDueAtUtc,
    nextDueAtIst: nextDueAtUtc ? formatIst(new Date(nextDueAtUtc)) : null,
    totalPages: pageCountRow.cnt,
    openIssuesBySeverity,
    integrations: {
      gsc:
        config.googleServiceAccountKeyPath || hasDesktopOAuthConfigured(path.dirname(config.dbPath))
          ? "CONFIGURED"
          : "UNCONFIGURED",
      ga4: config.googleServiceAccountKeyPath && config.ga4PropertyId ? "CONFIGURED" : "UNCONFIGURED",
      bing: config.bingApiKey ? "CONFIGURED" : "UNCONFIGURED",
      indexnow: config.indexnowKey ? "CONFIGURED" : "UNCONFIGURED",
      psi: config.psiApiKey ? "CONFIGURED" : "UNCONFIGURED",
    },
  };
}

export function getIntelligenceDashboardSnapshot(
  db: AutopilotDatabase,
  config: AutopilotConfig
): IntelligenceDashboardSnapshot {
  const countTable = (table: string) => {
    const r = db.db
      .prepare(`SELECT COUNT(*) AS cnt FROM ${table} WHERE site_id = ?`)
      .get(config.siteId) as { cnt: number };
    return r?.cnt ?? 0;
  };

  const aeoIssues = db.db
    .prepare("SELECT COUNT(*) AS cnt FROM aeo_questions WHERE site_id = ? AND issue_type != 'OK'")
    .get(config.siteId) as { cnt: number };

  const completedGeo = db.db
    .prepare("SELECT tnwebz_mentioned, tnwebz_cited, inaccurate_info FROM geo_observations WHERE site_id = ? AND status = 'COMPLETED'")
    .all(config.siteId) as { tnwebz_mentioned: number; tnwebz_cited: number; inaccurate_info: string | null }[];

  const geoMetrics =
    completedGeo.length === 0
      ? { completedObservations: 0, brandMentionRate: null, citationRate: null, accurateInfoRate: null }
      : {
          completedObservations: completedGeo.length,
          brandMentionRate: Number((completedGeo.filter((g) => g.tnwebz_mentioned === 1).length / completedGeo.length).toFixed(4)),
          citationRate: Number((completedGeo.filter((g) => g.tnwebz_cited === 1).length / completedGeo.length).toFixed(4)),
          accurateInfoRate: Number((completedGeo.filter((g) => !g.inaccurate_info).length / completedGeo.length).toFixed(4)),
        };

  const aiClient = new AiProviderClient(config, db);

  return {
    siteId: config.siteId,
    generatedAtUtc: nowUtcIso(),
    keywordOpportunitiesCount: countTable("keyword_opportunities"),
    cannibalizationCount: countTable("cannibalization_findings"),
    aeoIssuesCount: aeoIssues?.cnt ?? 0,
    geoMetrics,
    contentProposalsCount: countTable("content_proposals"),
    internalLinkSuggestionsCount: countTable("internal_link_proposals"),
    articleBriefsCount: countTable("article_briefs"),
    aiUsage: aiClient.getUsageSummary(),
  };
}
