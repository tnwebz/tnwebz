import type {
  AeoQuestionRecord,
  AiUsageSummary,
  ArticleBrief,
  AutopilotConfig,
  BrandMentionFinding,
  CannibalizationFinding,
  CompetitorGapFinding,
  ContentProposal,
  CrawledPage,
  DecisionAction,
  DetectedIssue,
  GeoObservationRecord,
  GeoVisibilityMetrics,
  HybridAiSuggestion,
  InternalLinkSuggestion,
  KeywordOpportunity,
  LocationIntelRecord,
  OptimizationHistoryRecord,
} from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import {
  analyzeKeywordOpportunities,
  detectCannibalization,
  type QueryObservation,
} from "../analyzers/keyword-intelligence.ts";
import { analyzeLocalSeo } from "../analyzers/local-seo-intelligence.ts";
import {
  runCompetitorIntelligence,
  shouldRunCompetitorCycle,
} from "../analyzers/competitor-intelligence.ts";
import { analyzeAeoReadiness } from "../analyzers/aeo-intelligence.ts";
import { runGeoMonitoring } from "../analyzers/geo-intelligence.ts";
import { analyzeBrandConsistency } from "../analyzers/brand-intelligence.ts";
import { generateContentProposals } from "../analyzers/content-optimization.ts";
import { analyzeInternalLinking } from "../analyzers/internal-linking.ts";
import {
  discoverBlogOpportunities,
  shouldRunBlogDiscovery,
} from "../analyzers/blog-discovery.ts";
import { runDecisionEngine } from "./decision-engine.ts";
import { AiProviderClient } from "../integrations/ai-provider.ts";
import { runHybridAiEnrichment } from "../analyzers/hybrid-intelligence.ts";
import { nowUtcIso } from "../utils/time.ts";

export interface IntelligenceBundle {
  keywordOpportunities: KeywordOpportunity[];
  cannibalization: CannibalizationFinding[];
  locations: LocationIntelRecord[];
  competitorGaps: CompetitorGapFinding[];
  aeoQuestions: AeoQuestionRecord[];
  geoObservations: GeoObservationRecord[];
  geoMetrics: GeoVisibilityMetrics;
  brandFindings: BrandMentionFinding[];
  contentProposals: ContentProposal[];
  internalLinks: InternalLinkSuggestion[];
  articleBriefs: ArticleBrief[];
  decisions: DecisionAction[];
  optimizationHistory: OptimizationHistoryRecord[];
  hybridAiSuggestions: HybridAiSuggestion[];
  aiUsage: AiUsageSummary;
}

export async function runIntelligenceSuite(
  runId: string,
  config: AutopilotConfig,
  db: AutopilotDatabase,
  pages: CrawledPage[],
  technicalIssues: DetectedIssue[],
  queryObservations: QueryObservation[] = [],
  options: { allowHybridAi?: boolean } = {}
): Promise<IntelligenceBundle> {
  const now = nowUtcIso();
  const aiClient = new AiProviderClient(config, db);

  // 1. Keyword intelligence & cannibalization
  const keywordOpportunities = analyzeKeywordOpportunities(queryObservations);
  const cannibalization = detectCannibalization(pages, queryObservations);
  const protectedUrls = new Set(
    keywordOpportunities
      .filter((k) => k.category === "STRONG_PERFORMER" && k.landingPage)
      .map((k) => k.landingPage as string)
  );

  // 2. Local SEO intelligence
  const idxRows = db.db
    .prepare(
      "SELECT url, verdict FROM indexing_history WHERE site_id = ? GROUP BY url HAVING checked_at = MAX(checked_at)"
    )
    .all(config.siteId) as { url: string; verdict: string }[];
  const idxMap = new Map(idxRows.map((r) => [r.url, r.verdict]));
  const locations = analyzeLocalSeo(pages, queryObservations, idxMap);

  // 3. Competitor intelligence (14-day cadence)
  const lastCompRow = db.db
    .prepare("SELECT MAX(captured_at) AS last_at FROM competitor_snapshots WHERE site_id = ?")
    .get(config.siteId) as { last_at: string | null } | undefined;
  let competitorGaps: CompetitorGapFinding[] = [];
  let compSnapshots: { name: string; url: string; category: string; status: number | null; title: string }[] = [];
  if (shouldRunCompetitorCycle(lastCompRow?.last_at ?? null, config.competitorIntervalDays)) {
    const comp = await runCompetitorIntelligence(config, pages);
    competitorGaps = comp.gaps;
    compSnapshots = comp.snapshots;
  }

  // 4. AEO, GEO & Brand intelligence
  const aeoQuestions = analyzeAeoReadiness(pages);
  const geo = await runGeoMonitoring(config);
  const brandFindings = analyzeBrandConsistency(pages);

  // 5. Content optimization & internal linking
  const contentProposals = generateContentProposals(pages, keywordOpportunities, protectedUrls);
  const internalLinks = analyzeInternalLinking(pages, config);

  // 6. Blog opportunity discovery (7-day cadence)
  const lastBriefRow = db.db
    .prepare("SELECT MAX(created_at) AS last_at FROM article_briefs WHERE site_id = ?")
    .get(config.siteId) as { last_at: string | null } | undefined;
  const articleBriefs = shouldRunBlogDiscovery(lastBriefRow?.last_at ?? null, config.blogIntervalDays)
    ? discoverBlogOpportunities(pages, keywordOpportunities, competitorGaps, aeoQuestions)
    : [];

  // 7. Hybrid AI enrichment (only changed/high-priority pages, zero-cost caps, and only when 72h hybrid_ai_optimization is due)
  const hybridAiSuggestions =
    options.allowHybridAi !== false
      ? await runHybridAiEnrichment(runId, config, aiClient, {
          pages,
          changedUrls: new Set(),
          technicalIssues,
          keywordOpps: keywordOpportunities,
          aeoRecords: aeoQuestions,
          brandFindings,
        })
      : [];

  // 8. Decision engine
  const decisions = runDecisionEngine(db, config, {
    technicalIssues,
    keywordOpps: keywordOpportunities,
    aeoRecords: aeoQuestions,
    contentProposals,
    linkSuggestions: internalLinks,
  });

  // 8. Optimization history snapshot
  const optRows = db.db
    .prepare(
      "SELECT url, change_category, changed_at, prev_fingerprint, new_fingerprint, eval_window_days, outcome, rollback_recommended FROM optimization_history WHERE site_id = ? ORDER BY changed_at DESC LIMIT 50"
    )
    .all(config.siteId) as {
    url: string;
    change_category: string;
    changed_at: string;
    prev_fingerprint: string;
    new_fingerprint: string;
    eval_window_days: 7 | 14 | 28;
    outcome: OptimizationHistoryRecord["outcome"];
    rollback_recommended: number;
  }[];

  const optimizationHistory: OptimizationHistoryRecord[] = optRows.map((r) => ({
    url: r.url,
    changeCategory: r.change_category,
    changedAt: r.changed_at,
    prevFingerprint: r.prev_fingerprint,
    newFingerprint: r.new_fingerprint,
    evalWindowDays: r.eval_window_days,
    outcome: r.outcome,
    rollbackRecommended: r.rollback_recommended === 1,
  }));

  // Persist Phase 12.2 intelligence rows
  db.transaction(() => {
    const kwStmt = db.db.prepare(`
      INSERT INTO keyword_opportunities (run_id, site_id, query, landing_page, clicks, impressions, ctr, position, position_delta, ctr_delta, category, opportunity_score, confidence, score_breakdown_json, is_geographic, detected_location, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const k of keywordOpportunities) {
      kwStmt.run(
        runId,
        config.siteId,
        k.query,
        k.landingPage,
        k.clicks,
        k.impressions,
        k.ctr,
        k.position,
        k.positionDelta,
        k.ctrDelta,
        k.category,
        k.opportunityScore,
        k.confidence,
        JSON.stringify(k.scoreBreakdown),
        k.isGeographicKeyword ? 1 : 0,
        k.detectedLocation,
        now
      );
    }

    const canStmt = db.db.prepare(`
      INSERT INTO cannibalization_findings (run_id, site_id, query_or_topic, competing_urls_json, overlap_type, severity, similarity_score, legitimate_multi, recommendation, detected_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of cannibalization) {
      canStmt.run(
        runId,
        config.siteId,
        c.queryOrTopic,
        JSON.stringify(c.competingUrls),
        c.overlapType,
        c.severity,
        c.similarityScore,
        c.legitimateMultiVisibility ? 1 : 0,
        c.recommendation,
        now
      );
    }

    const locStmt = db.db.prepare(`
      INSERT INTO location_performance (run_id, site_id, url, slug, city_name, is_priority_market, impressions, clicks, avg_position, indexing_status, content_completeness_score, has_service_links, has_portfolio_evidence, has_faq_coverage, has_unsupported_address_claim, recommendation, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const l of locations) {
      locStmt.run(
        runId,
        config.siteId,
        l.url,
        l.slug,
        l.cityName,
        l.isPriorityMarket ? 1 : 0,
        l.impressions,
        l.clicks,
        l.avgPosition,
        l.indexingStatus,
        l.contentCompletenessScore,
        l.hasServiceLinks ? 1 : 0,
        l.hasPortfolioEvidence ? 1 : 0,
        l.hasFaqCoverage ? 1 : 0,
        l.hasUnsupportedAddressClaim ? 1 : 0,
        l.recommendation,
        now
      );
    }

    const compStmt = db.db.prepare(`
      INSERT INTO competitor_snapshots (run_id, site_id, competitor_name, competitor_url, category, status_code, title, topics_json, gaps_json, captured_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of compSnapshots) {
      compStmt.run(
        runId,
        config.siteId,
        s.name,
        s.url,
        s.category,
        s.status,
        s.title,
        "[]",
        JSON.stringify(competitorGaps.filter((g) => g.competitorName === s.name)),
        now
      );
    }

    const aeoStmt = db.db.prepare(`
      INSERT INTO aeo_questions (run_id, site_id, question, category, target_url, has_direct_answer, has_question_heading, has_schema_match, issue_type, suggestion, checked_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of aeoQuestions) {
      aeoStmt.run(
        runId,
        config.siteId,
        a.question,
        a.category,
        a.targetUrl,
        a.hasDirectAnswer ? 1 : 0,
        a.hasQuestionHeading ? 1 : 0,
        a.hasSchemaMatch ? 1 : 0,
        a.issueType,
        a.suggestion,
        now
      );
    }

    const geoStmt = db.db.prepare(`
      INSERT INTO geo_observations (run_id, site_id, question, provider, model_or_surface, search_grounded, tnwebz_mentioned, tnwebz_cited, cited_url, other_brands_json, inaccurate_info, limitations, status, observed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const g of geo.observations) {
      geoStmt.run(
        runId,
        config.siteId,
        g.question,
        g.provider,
        g.modelOrSurface,
        g.searchGrounded ? 1 : 0,
        g.tnwebzMentioned ? 1 : 0,
        g.tnwebzCited ? 1 : 0,
        g.citedUrl,
        JSON.stringify(g.otherBrands),
        g.inaccurateInfo,
        g.limitations,
        g.status,
        g.observedAt
      );
    }

    const brandStmt = db.db.prepare(`
      INSERT INTO brand_mentions (run_id, site_id, surface, url, issue_type, severity, details, checked_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const b of brandFindings) {
      brandStmt.run(runId, config.siteId, b.surface, b.url, b.issueType, b.severity, b.details, now);
    }

    const briefStmt = db.db.prepare(`
      INSERT INTO article_briefs (run_id, site_id, title, slug, opportunity_type, search_intent, outline_json, direct_answer, internal_links_json, required_sources_json, missing_factual_info_json, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(site_id, slug) DO UPDATE SET
        run_id = excluded.run_id,
        opportunity_type = excluded.opportunity_type,
        outline_json = excluded.outline_json
    `);
    for (const br of articleBriefs) {
      briefStmt.run(
        runId,
        config.siteId,
        br.title,
        br.slug,
        br.opportunityType,
        br.searchIntent,
        JSON.stringify(br.outline),
        br.directAnswer,
        JSON.stringify(br.internalLinks),
        JSON.stringify(br.requiredSources),
        JSON.stringify(br.missingFactualInfo),
        br.status,
        now
      );
    }

    const cpStmt = db.db.prepare(`
      INSERT INTO content_proposals (run_id, site_id, target_url, reason, evidence, current_content, proposed_replacement, expected_benefit, risk_classification, confidence, original_fingerprint, rollback_info, status, reject_reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const cp of contentProposals) {
      cpStmt.run(
        runId,
        config.siteId,
        cp.targetUrl,
        cp.reason,
        cp.evidence,
        cp.currentContent,
        cp.proposedReplacement,
        cp.expectedBenefit,
        cp.riskClassification,
        cp.confidence,
        cp.originalFingerprint,
        cp.rollbackInfo,
        cp.status,
        cp.rejectReason ?? null,
        now
      );
    }

    const ilStmt = db.db.prepare(`
      INSERT INTO internal_link_proposals (run_id, site_id, source_url, target_url, anchor_text, relevance_score, reason, safe_auto_eligible, applied, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const il of internalLinks) {
      ilStmt.run(
        runId,
        config.siteId,
        il.sourceUrl,
        il.targetUrl,
        il.anchorText,
        il.relevanceScore,
        il.reason,
        il.safeAutoEligible ? 1 : 0,
        il.applied ? 1 : 0,
        now
      );
    }
  });

  return {
    keywordOpportunities,
    cannibalization,
    locations,
    competitorGaps,
    aeoQuestions,
    geoObservations: geo.observations,
    geoMetrics: geo.metrics,
    brandFindings,
    contentProposals,
    internalLinks,
    articleBriefs,
    decisions,
    optimizationHistory,
    hybridAiSuggestions,
    aiUsage: aiClient.getUsageSummary(),
  };
}
