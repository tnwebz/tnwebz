import type {
  ContentProposal,
  CrawledPage,
  KeywordOpportunity,
} from "../types.ts";

const PROTECTED_ENTITY_TERMS = [
  "nithish s s",
  "tnwebzz@gmail.com",
  "+91 8608113558",
  "₹7,499",
  "₹14,999",
  "₹29,999",
];

const FORBIDDEN_CLAIMS_RE = /(?:₹\s*3,?999|₹\s*4,?000|100%\s*guaranteed\s*#1|lifetime\s*free\s*custom\s*software|branch\s+office\s+in\s+every|source\s+code\s+included\s+in\s+starter)/i;

export function validateContentProposal(
  proposal: ContentProposal,
  existingProposals: ContentProposal[] = []
): { valid: boolean; reason?: string } {
  const text = `${proposal.proposedReplacement} ${proposal.reason}`.trim();
  if (!text) return { valid: false, reason: "Empty proposal text" };

  if (FORBIDDEN_CLAIMS_RE.test(text)) {
    return {
      valid: false,
      reason: "Violates Business Information Protection (outdated price, policy conflict, or unsupported claim)",
    };
  }

  // Reject attempts to alter protected business identity values
  const curLower = proposal.currentContent.toLowerCase();
  const propLower = proposal.proposedReplacement.toLowerCase();
  for (const term of PROTECTED_ENTITY_TERMS) {
    if (curLower.includes(term) && !propLower.includes(term)) {
      return {
        valid: false,
        reason: `Proposal removes protected business entity token: ${term}`,
      };
    }
  }

  // Keyword stuffing heuristic: any single word (>4 chars) repeated >= 6 times in a short snippet
  const words = propLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 4);
  const counts = new Map<string, number>();
  for (const w of words) {
    counts.set(w, (counts.get(w) ?? 0) + 1);
    if ((counts.get(w) ?? 0) >= 6 && words.length < 60) {
      return { valid: false, reason: `Potential keyword stuffing detected for "${w}"` };
    }
  }

  // Duplicate proposal prevention
  const isDup = existingProposals.some(
    (p) => p.targetUrl === proposal.targetUrl && p.reason === proposal.reason
  );
  if (isDup) {
    return { valid: false, reason: "Duplicate proposal for same URL and reason" };
  }

  return { valid: true };
}

export function generateContentProposals(
  pages: CrawledPage[],
  keywordOpps: KeywordOpportunity[],
  protectedUrls: Set<string> = new Set()
): ContentProposal[] {
  const proposals: ContentProposal[] = [];

  for (const page of pages) {
    if (page.status !== 200) continue;

    // Protect strong-performing pages unless there is a factual/price error
    const isProtected = protectedUrls.has(page.url);

    if (page.hasOutdatedPrice) {
      const p: ContentProposal = {
        targetUrl: page.url,
        reason: "Outdated package price detected",
        evidence: `Rendered HTML on ${page.path} matched deprecated ₹3,999/₹4,000 pattern.`,
        currentContent: "Deprecated package pricing reference",
        proposedReplacement: "Update to official pricing: Starter ₹7,499, Professional ₹14,999, Enterprise starting from ₹29,999.",
        expectedBenefit: "Restores pricing consistency across visible HTML, metadata, and structured data.",
        riskClassification: "LOW",
        confidence: "HIGH",
        requiredVerification: "npm run build && npm run seo:audit:node",
        originalFingerprint: page.contentFingerprint,
        rollbackInfo: "Revert target component/data file via git checkout",
        status: "PROPOSED",
      };
      const check = validateContentProposal(p, proposals);
      proposals.push(check.valid ? p : { ...p, status: "REJECTED", rejectReason: check.reason });
      continue;
    }

    if (isProtected) continue;

    if (!page.metaDescription || page.metaDescription.length < 70) {
      const topKw = keywordOpps.find((k) => k.landingPage === page.url);
      const p: ContentProposal = {
        targetUrl: page.url,
        reason: "Weak or missing meta description",
        evidence: `Meta description length is ${page.metaDescription.length} chars.${topKw ? ` Top query: "${topKw.query}"` : ""}`,
        currentContent: page.metaDescription || "(empty)",
        proposedReplacement: `Add a concise 130-155 character summary describing ${page.h1Text || page.path} for Chengalpattu & Chennai businesses.`,
        expectedBenefit: "Improves snippet clarity and search CTR.",
        riskClassification: "LOW",
        confidence: "MEDIUM",
        requiredVerification: "npm run build",
        originalFingerprint: page.metadataFingerprint,
        rollbackInfo: "Revert metadata export in route page.tsx",
        status: "PROPOSED",
      };
      const check = validateContentProposal(p, proposals);
      proposals.push(check.valid ? p : { ...p, status: "REJECTED", rejectReason: check.reason });
    }
  }

  return proposals;
}
