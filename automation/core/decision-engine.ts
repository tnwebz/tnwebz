import type {
  AeoQuestionRecord,
  AutopilotConfig,
  ContentProposal,
  DecisionAction,
  DetectedIssue,
  InternalLinkSuggestion,
  KeywordOpportunity,
  OptimizationHistoryRecord,
} from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";

export function isPageInEditorialCooldown(
  db: AutopilotDatabase,
  siteId: string,
  url: string,
  cooldownDays: number,
  nowMs = Date.now()
): boolean {
  const row = db.db
    .prepare(
      "SELECT changed_at FROM optimization_history WHERE site_id = ? AND url = ? ORDER BY changed_at DESC LIMIT 1"
    )
    .get(siteId, url) as { changed_at: string } | undefined;

  if (!row?.changed_at) return false;
  const changedMs = Date.parse(row.changed_at);
  if (Number.isNaN(changedMs)) return false;
  return nowMs - changedMs < cooldownDays * 86400 * 1000;
}

export function evaluateOptimizationOutcome(
  prevClicks: number,
  newClicks: number,
  prevPosition: number,
  newPosition: number,
  daysElapsed: number
): { outcome: OptimizationHistoryRecord["outcome"]; rollbackRecommended: boolean } {
  if (daysElapsed < 7) {
    return { outcome: "INSUFFICIENT_DATA", rollbackRecommended: false };
  }

  const posDelta = prevPosition - newPosition; // positive = improved rank
  const clickDelta = newClicks - prevClicks;

  if (daysElapsed >= 28 && posDelta <= -4 && clickDelta < 0) {
    return { outcome: "NEGATIVE", rollbackRecommended: true };
  }
  if (posDelta >= 2 || clickDelta >= 5) {
    return { outcome: "POSITIVE", rollbackRecommended: false };
  }
  if (Math.abs(posDelta) < 1.5 && Math.abs(clickDelta) <= 2) {
    return { outcome: "STABLE", rollbackRecommended: false };
  }
  return { outcome: "INCONCLUSIVE", rollbackRecommended: false };
}

export function runDecisionEngine(
  db: AutopilotDatabase,
  config: AutopilotConfig,
  input: {
    technicalIssues: DetectedIssue[];
    keywordOpps: KeywordOpportunity[];
    aeoRecords: AeoQuestionRecord[];
    contentProposals: ContentProposal[];
    linkSuggestions: InternalLinkSuggestion[];
  }
): DecisionAction[] {
  const actions: DecisionAction[] = [];

  // 1. Critical technical issues bypass editorial cooldown
  for (const issue of input.technicalIssues) {
    if (issue.severity === "CRITICAL" || issue.severity === "HIGH") {
      actions.push({
        url: issue.url,
        category: "technical_seo",
        priority: issue.severity,
        decision: "PROPOSE",
        reason: `${issue.ruleId}: ${issue.title}`,
        evidence: issue.evidence,
      });
    }
  }

  // 2. Content proposals respect 28-day editorial cooldown & strong-performer protection
  for (const prop of input.contentProposals) {
    if (prop.status === "REJECTED") {
      actions.push({
        url: prop.targetUrl,
        category: "content_optimization",
        priority: "LOW",
        decision: "REJECTED",
        reason: prop.rejectReason ?? "Rejected by validation guardrails",
        evidence: prop.evidence,
      });
      continue;
    }

    if (isPageInEditorialCooldown(db, config.siteId, prop.targetUrl, config.editorialCooldownDays)) {
      actions.push({
        url: prop.targetUrl,
        category: "content_optimization",
        priority: "MEDIUM",
        decision: "COOLDOWN_SKIP",
        reason: `Skipped due to ${config.editorialCooldownDays}-day editorial cooldown`,
        evidence: prop.evidence,
      });
      continue;
    }

    actions.push({
      url: prop.targetUrl,
      category: "content_optimization",
      priority: prop.confidence === "HIGH" ? "HIGH" : "MEDIUM",
      decision: "PROPOSE",
      reason: prop.reason,
      evidence: prop.evidence,
    });
  }

  // 3. High-confidence commercial keyword quick wins
  for (const kw of input.keywordOpps.filter((k) => k.category === "QUICK_WIN" && k.confidence !== "LOW").slice(0, 5)) {
    actions.push({
      url: kw.landingPage ?? config.siteUrl,
      category: "keyword_quick_win",
      priority: "HIGH",
      decision: "PROPOSE",
      reason: `Quick-win query "${kw.query}" at position ${kw.position} (score ${kw.opportunityScore}/100)`,
      evidence: `impressions=${kw.impressions}, clicks=${kw.clicks}, ctr=${kw.ctr}`,
    });
  }

  // 4. AEO issues
  for (const aeo of input.aeoRecords.filter((a) => a.issueType !== "OK")) {
    actions.push({
      url: aeo.targetUrl,
      category: "aeo_optimization",
      priority: aeo.issueType === "OUTDATED_PRICE" ? "HIGH" : "MEDIUM",
      decision: "PROPOSE",
      reason: `${aeo.issueType}: ${aeo.question}`,
      evidence: aeo.suggestion ?? "",
    });
  }

  // 5. Internal linking suggestions
  for (const link of input.linkSuggestions.slice(0, config.maxModifiedPagesPerCycle)) {
    actions.push({
      url: link.sourceUrl,
      category: "internal_linking",
      priority: "MEDIUM",
      decision: "PROPOSE",
      reason: `Suggest link to ${link.targetUrl} ("${link.anchorText}")`,
      evidence: link.reason,
    });
  }

  if (actions.length === 0) {
    actions.push({
      url: config.siteUrl,
      category: "summary",
      priority: "LOW",
      decision: "NO_ACTION",
      reason: "No actionable SEO, AEO, GEO, or content changes required in this cycle.",
      evidence: "All monitored checks clean or within cooldown.",
    });
  }

  return actions;
}
