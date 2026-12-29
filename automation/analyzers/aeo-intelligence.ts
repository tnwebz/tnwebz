import type { AeoQuestionRecord, CrawledPage } from "../types.ts";

interface ExpectedAeoQuestion {
  question: string;
  category: string;
  targetPath: string;
  requiredTerms: string[];
}

const CORE_AEO_QUESTIONS: ExpectedAeoQuestion[] = [
  {
    question: "How much does website development cost?",
    category: "Pricing",
    targetPath: "/pricing",
    requiredTerms: ["7,499", "14,999", "29,999"],
  },
  {
    question: "Can customers receive the source code?",
    category: "Ownership",
    targetPath: "/faq",
    requiredTerms: ["professional", "enterprise"],
  },
  {
    question: "Are domains and hosting included?",
    category: "Domain and hosting",
    targetPath: "/pricing",
    requiredTerms: ["domain", "hosting"],
  },
  {
    question: "Are in-person consultations available?",
    category: "Local consultation",
    targetPath: "/contact",
    requiredTerms: ["chengalpattu", "chennai"],
  },
  {
    question: "Can billing software work without internet?",
    category: "Billing software",
    targetPath: "/services/custom-software-development",
    requiredTerms: ["offline", "billing"],
  },
  {
    question: "Can TNWebz develop Android and iOS applications?",
    category: "Mobile application development",
    targetPath: "/services/mobile-app-development",
    requiredTerms: ["android", "ios"],
  },
];

export function analyzeAeoReadiness(pages: CrawledPage[]): AeoQuestionRecord[] {
  const results: AeoQuestionRecord[] = [];
  const pageByPath = new Map(pages.map((p) => [p.path, p]));

  for (const item of CORE_AEO_QUESTIONS) {
    const page = pageByPath.get(item.targetPath) ?? pageByPath.get("/");
    if (!page) {
      results.push({
        question: item.question,
        category: item.category,
        targetUrl: item.targetPath,
        hasDirectAnswer: false,
        hasQuestionHeading: false,
        hasSchemaMatch: false,
        issueType: "MISSING_ANSWER",
        suggestion: `Target page ${item.targetPath} was not crawled; ensure AEO answer is present.`,
      });
      continue;
    }

    const combined = `${page.title} ${page.h1Text} ${page.headingsJson} ${page.metaDescription}`.toLowerCase();
    const hasHeading = item.requiredTerms.some((t) => combined.includes(t)) || page.faqCount > 0;
    const hasSchemaMatch = page.faqCount > 0 && !page.faqMismatch;

    let issueType: AeoQuestionRecord["issueType"] = "OK";
    let suggestion: string | null = null;

    if (page.hasOutdatedPrice) {
      issueType = "OUTDATED_PRICE";
      suggestion = `Replace deprecated ₹3,999/₹4,000 pricing on ${page.path} with current packages.`;
    } else if (page.faqMismatch) {
      issueType = "FAQ_SCHEMA_MISMATCH";
      suggestion = `Synchronize FAQPage JSON-LD answers with visible HTML on ${page.path}.`;
    } else if (!hasHeading && page.faqCount === 0) {
      issueType = "MISSING_ANSWER";
      suggestion = `Add a clear Q&A section for "${item.question}" on ${page.path}.`;
    }

    results.push({
      question: item.question,
      category: item.category,
      targetUrl: page.url,
      hasDirectAnswer: !page.hasOutdatedPrice && page.contentLength > 500,
      hasQuestionHeading: hasHeading,
      hasSchemaMatch,
      issueType,
      suggestion,
    });
  }

  return results;
}
