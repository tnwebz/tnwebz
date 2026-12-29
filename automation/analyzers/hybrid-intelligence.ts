import type {
  AeoQuestionRecord,
  AutopilotConfig,
  BrandMentionFinding,
  CrawledPage,
  DetectedIssue,
  HybridAiSuggestion,
  KeywordOpportunity,
} from "../types.ts";
import {
  AiProviderClient,
  parseAndValidateStructuredSuggestions,
} from "../integrations/ai-provider.ts";
import { assignPriorityGroup } from "../monitors/indexing-monitor.ts";

const HYBRID_SYSTEM_PROMPT = `You are an SEO, AEO, and GEO optimization analyst for TNWebz (https://tnwebz.com), serving Chengalpattu and Chennai.
Verified facts (NEVER contradict or fabricate):
- Pricing: Starter ₹7,499, Professional ₹14,999, Enterprise starting from ₹29,999.
- Source code handover: Professional and Enterprise packages only.
- Founder: Nithish S S.
- In-person consultation: by appointment in Chengalpattu and Chennai.
Return ONLY a JSON array of objects with keys:
targetUrl, issue, supportingEvidence, suggestedImprovement, confidence (HIGH|MEDIUM|LOW), riskLevel (LOW|MEDIUM|HIGH), expectedBenefit, validationRequirements (string[]).`;

export async function runHybridAiEnrichment(
  runId: string,
  config: AutopilotConfig,
  aiClient: AiProviderClient,
  input: {
    pages: CrawledPage[];
    changedUrls: Set<string>;
    technicalIssues: DetectedIssue[];
    keywordOpps: KeywordOpportunity[];
    aeoRecords: AeoQuestionRecord[];
    brandFindings: BrandMentionFinding[];
  }
): Promise<HybridAiSuggestion[]> {
  // Select only changed or high-priority (P1/P2) pages with issues, capped by cycle limit
  const issueUrls = new Set(input.technicalIssues.map((i) => i.url));
  const aeoIssueUrls = new Set(
    input.aeoRecords.filter((a) => a.issueType !== "OK").map((a) => a.targetUrl)
  );

  const candidatePages = input.pages
    .filter((p) => {
      if (p.status !== 200) return false;
      const prio = assignPriorityGroup(p.path);
      return (
        input.changedUrls.has(p.url) ||
        issueUrls.has(p.url) ||
        aeoIssueUrls.has(p.url) ||
        prio === "P1"
      );
    })
    .slice(0, Math.max(1, config.aiMaxRequestsPerCycle));

  if (candidatePages.length === 0) return [];

  const suggestions: HybridAiSuggestion[] = [];

  for (const page of candidatePages) {
    const pageIssues = input.technicalIssues
      .filter((i) => i.url === page.url)
      .map((i) => `${i.ruleId}: ${i.title}`);
    const pageKws = input.keywordOpps
      .filter((k) => k.landingPage === page.url)
      .slice(0, 5)
      .map((k) => `${k.query} (pos ${k.position}, imp ${k.impressions})`);
    const pageAeo = input.aeoRecords
      .filter((a) => a.targetUrl === page.url && a.issueType !== "OK")
      .map((a) => `${a.issueType}: ${a.question}`);
    const pageBrand = input.brandFindings
      .filter((b) => b.url === page.url)
      .map((b) => `${b.issueType}: ${b.details}`);

    const summaryPayload = JSON.stringify({
      url: page.url,
      title: page.title,
      metaDescription: page.metaDescription,
      h1: page.h1Text,
      schemaTypes: page.schemaTypes,
      faqCount: page.faqCount,
      issues: pageIssues,
      keywords: pageKws,
      aeoGaps: pageAeo,
      brandFindings: pageBrand,
    });

    const res = await aiClient.generate(runId, {
      purpose: "hybrid_seo_aeo_geo",
      systemPrompt: HYBRID_SYSTEM_PROMPT,
      userContent: summaryPayload,
      contentFingerprint: `${page.contentFingerprint}:${page.metadataFingerprint}:${page.schemaFingerprint}`,
    });

    if (res.ok && res.text) {
      const parsed = parseAndValidateStructuredSuggestions(res.text);
      if (parsed.valid) {
        suggestions.push(...parsed.suggestions);
        continue;
      }
    }

    if (res.quotaExhausted) {
      break;
    }
  }

  return suggestions;
}
