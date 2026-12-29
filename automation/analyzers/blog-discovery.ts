import type {
  AeoQuestionRecord,
  ArticleBrief,
  CompetitorGapFinding,
  CrawledPage,
  KeywordOpportunity,
} from "../types.ts";

interface RoadmapSeed {
  title: string;
  slug: string;
  opportunityType: ArticleBrief["opportunityType"];
  searchIntent: string;
  supportingService: string;
  outline: string[];
  requiredSources: string[];
}

const ROADMAP_SEEDS: RoadmapSeed[] = [
  {
    title: "E-commerce Website Development Cost in India",
    slug: "ecommerce-website-development-cost-india",
    opportunityType: "PRICING_GUIDE",
    searchIntent: "Commercial investigation — online store pricing & payment gateway scope",
    supportingService: "/services/ecommerce-development",
    outline: [
      "Direct pricing & package factors",
      "Catalogue, cart & checkout requirements",
      "Payment gateway & order workflow costs",
      "Starter vs Professional vs Enterprise suitability",
    ],
    requiredSources: ["src/lib/pricing-config.ts", "/work/dry-fruits-nuts", "/work/lights-up-candles"],
  },
  {
    title: "Website vs Mobile App for Small Businesses",
    slug: "website-vs-mobile-app-for-businesses",
    opportunityType: "COMPARISON_GUIDE",
    searchIntent: "Commercial AEO — choosing between responsive web and native mobile app",
    supportingService: "/services/mobile-app-development",
    outline: [
      "Direct comparison summary",
      "When a responsive website is enough",
      "When Android/iOS apps add value",
      "Cost & maintenance considerations",
    ],
    requiredSources: ["/services/website-development", "/services/mobile-app-development"],
  },
  {
    title: "Website Maintenance Charges & Support Scope",
    slug: "website-maintenance-charges-guide",
    opportunityType: "NEW_ARTICLE",
    searchIntent: "Commercial — ongoing security, dependency, and content update scope",
    supportingService: "/services/website-maintenance",
    outline: [
      "What website maintenance covers",
      "Security & dependency updates",
      "Hosting & domain renewal policy",
    ],
    requiredSources: ["/services/website-maintenance", "/pricing"],
  },
];

export function shouldRunBlogDiscovery(
  lastBlogRunIso: string | null,
  intervalDays: number,
  nowMs = Date.now()
): boolean {
  if (!lastBlogRunIso) return true;
  const ms = Date.parse(lastBlogRunIso);
  if (Number.isNaN(ms)) return true;
  return nowMs - ms >= intervalDays * 24 * 60 * 60 * 1000;
}

export function discoverBlogOpportunities(
  pages: CrawledPage[],
  keywordOpps: KeywordOpportunity[],
  competitorGaps: CompetitorGapFinding[],
  aeoRecords: AeoQuestionRecord[]
): ArticleBrief[] {
  const existingBlogPaths = new Set(pages.filter((p) => p.path.startsWith("/blog/")).map((p) => p.path));
  const briefs: ArticleBrief[] = [];

  for (const seed of ROADMAP_SEEDS) {
    const targetPath = `/blog/${seed.slug}`;
    const alreadyExists = existingBlogPaths.has(targetPath);

    briefs.push({
      title: seed.title,
      slug: seed.slug,
      opportunityType: alreadyExists ? "IMPROVE_EXISTING" : seed.opportunityType,
      searchIntent: seed.searchIntent,
      outline: seed.outline,
      directAnswer: `Draft outline grounded in verified TNWebz services (${seed.supportingService}) and official pricing.`,
      internalLinks: [seed.supportingService, "/pricing", "/contact"],
      requiredSources: seed.requiredSources,
      missingFactualInfo: [
        "Owner review of project-specific examples before publishing",
      ],
      status: "draft",
    });
  }

  // Add content-gap queries that don't have a matching landing page
  for (const kw of keywordOpps.filter((k) => k.category === "CONTENT_GAP").slice(0, 3)) {
    const slug = kw.query
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!slug || existingBlogPaths.has(`/blog/${slug}`)) continue;

    briefs.push({
      title: `Guide: ${kw.query}`,
      slug,
      opportunityType: "NEW_ARTICLE",
      searchIntent: `Captured from search query "${kw.query}" (${kw.impressions} impressions)`,
      outline: ["Direct answer", "Practical business requirements", "TNWebz approach & next steps"],
      directAnswer: `Draft brief addressing "${kw.query}" without fabricating unverified claims.`,
      internalLinks: ["/services", "/pricing", "/contact"],
      requiredSources: ["Verified TNWebz service capabilities"],
      missingFactualInfo: ["Confirm real project examples if applicable"],
      status: "draft",
    });
  }

  // Ensure AEO/competitor signals are referenced in notes if needed
  if (aeoRecords.some((a) => a.issueType !== "OK") && competitorGaps.length > 0 && briefs.length === 0) {
    briefs.push({
      title: "TNWebz FAQ & Service Comparison Update",
      slug: "tnwebz-faq-service-update",
      opportunityType: "FAQ_ADDITION",
      searchIntent: "AEO FAQ alignment",
      outline: ["FAQ updates"],
      directAnswer: "Update existing FAQ pages rather than creating a new article.",
      internalLinks: ["/faq", "/pricing"],
      requiredSources: ["/faq"],
      missingFactualInfo: [],
      status: "draft",
    });
  }

  return briefs;
}
