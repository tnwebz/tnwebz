import type { BrandMentionFinding, CrawledPage } from "../types.ts";

export function analyzeBrandConsistency(pages: CrawledPage[]): BrandMentionFinding[] {
  const findings: BrandMentionFinding[] = [];
  const keyPaths = new Set(["/", "/about", "/contact"]);

  for (const page of pages) {
    const text = `${page.title} ${page.h1Text} ${page.metaDescription}`;

    if (/\btnwebz\b/i.test(text) && !text.includes("TNWebz") && !text.includes("TN Webz")) {
      findings.push({
        surface: "title_or_heading",
        url: page.url,
        issueType: "SPELLING_INCONSISTENCY",
        severity: "LOW",
        details: `Inconsistent brand capitalization in title/H1 on ${page.path}`,
      });
    }

    if (/\bgovernment\s+of\s+tamil\s+nadu\b|\btamil\s+nadu\s+govt\b/i.test(text)) {
      findings.push({
        surface: "brand_context",
        url: page.url,
        issueType: "GOVERNMENT_AMBIGUITY",
        severity: "HIGH",
        details: `Page ${page.path} references Tamil Nadu government terms that could confuse TNWebz brand identity.`,
      });
    }

    if (keyPaths.has(page.path)) {
      const hasOrg = page.schemaTypes.some((t) =>
        ["Organization", "ProfessionalService", "LocalBusiness"].includes(t)
      );
      if (!hasOrg && page.path === "/") {
        findings.push({
          surface: "structured_data",
          url: page.url,
          issueType: "MISSING_ENTITY",
          severity: "MEDIUM",
          details: "Homepage missing Organization/ProfessionalService JSON-LD entity.",
        });
      }
      if (page.path === "/about" && !page.schemaTypes.includes("Person")) {
        findings.push({
          surface: "structured_data",
          url: page.url,
          issueType: "FOUNDER_MISMATCH",
          severity: "MEDIUM",
          details: "About page missing Person schema for founder Nithish S S.",
        });
      }
    }
  }

  return findings;
}
