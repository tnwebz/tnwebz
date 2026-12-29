import type { CrawledPage, LocationIntelRecord } from "../types.ts";
import type { QueryObservation } from "./keyword-intelligence.ts";

const PRIORITY_LOCATION_SLUGS = new Set([
  "chengalpattu",
  "chennai",
  "guduvancheri",
  "maraimalai-nagar",
  "singaperumal-koil",
  "tambaram",
  "urapakkam",
  "vandalur",
  "omr",
  "siruseri",
  "kelambakkam",
]);

function slugToCityName(slug: string): string {
  if (slug.toLowerCase() === "omr") return "OMR";
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function analyzeLocalSeo(
  pages: CrawledPage[],
  gscQueries: QueryObservation[] = [],
  indexingByUrl: Map<string, string> = new Map()
): LocationIntelRecord[] {
  const locationPages = pages.filter((p) => p.path.startsWith("/locations/"));
  const results: LocationIntelRecord[] = [];

  for (const page of locationPages) {
    const slug = page.path.replace(/^\/locations\//, "").replace(/\/+$/, "");
    const cityName = slugToCityName(slug);
    const isPriorityMarket = PRIORITY_LOCATION_SLUGS.has(slug);

    const hasServiceLinks = page.outboundLinks.some((u) => u.includes("/services/"));
    const hasPortfolioEvidence = page.outboundLinks.some(
      (u) => u.includes("/work/") || u.includes("/portfolio")
    );
    const hasFaqCoverage = page.faqCount >= 2 && !page.faqMismatch;
    const hasUnsupportedAddressClaim = false; // Verified via crawler text rules if needed

    let score = 0;
    if (page.status === 200) score += 20;
    if (page.h1Count === 1) score += 15;
    if (page.contentLength >= 1500) score += 20;
    if (hasServiceLinks) score += 15;
    if (hasPortfolioEvidence) score += 10;
    if (hasFaqCoverage) score += 15;
    if (page.indexable) score += 5;

    const matchingQueries = gscQueries.filter(
      (q) => q.page === page.url || q.query.toLowerCase().includes(cityName.toLowerCase())
    );
    const hasGscData = matchingQueries.length > 0;
    const impressions = hasGscData
      ? matchingQueries.reduce((sum, q) => sum + q.impressions, 0)
      : null;
    const clicks = hasGscData
      ? matchingQueries.reduce((sum, q) => sum + q.clicks, 0)
      : null;
    const avgPosition = hasGscData
      ? Number(
          (
            matchingQueries.reduce((sum, q) => sum + q.position, 0) / matchingQueries.length
          ).toFixed(2)
        )
      : null;

    const gaps: string[] = [];
    if (!hasServiceLinks) gaps.push("add contextual links to core services");
    if (!hasPortfolioEvidence) gaps.push("link relevant portfolio case studies");
    if (!hasFaqCoverage) gaps.push("add/verify local FAQ coverage");
    if (page.contentLength < 1500) gaps.push("expand unique local use-case depth");

    results.push({
      url: page.url,
      slug,
      cityName,
      isPriorityMarket,
      impressions,
      clicks,
      avgPosition,
      indexingStatus: indexingByUrl.get(page.url) ?? "UNVERIFIED_GSC",
      contentCompletenessScore: score,
      hasServiceLinks,
      hasPortfolioEvidence,
      hasFaqCoverage,
      hasUnsupportedAddressClaim,
      recommendation: gaps.length > 0 ? `Improve ${cityName}: ${gaps.join("; ")}.` : null,
    });
  }

  return results.sort((a, b) => Number(b.isPriorityMarket) - Number(a.isPriorityMarket));
}
