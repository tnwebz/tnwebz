import type {
  AutopilotConfig,
  CrawledPage,
  InternalLinkSuggestion,
} from "../types.ts";

interface LinkingRule {
  sourcePrefix: string;
  targetPath: string;
  anchorText: string;
  reason: string;
  relevanceScore: number;
}

const SEMANTIC_RULES: LinkingRule[] = [
  {
    sourcePrefix: "/blog/",
    targetPath: "/pricing",
    anchorText: "website development pricing",
    reason: "Connect educational guides to transparent TNWebz package pricing.",
    relevanceScore: 0.9,
  },
  {
    sourcePrefix: "/blog/",
    targetPath: "/services/custom-software-development",
    anchorText: "custom software development",
    reason: "Connect billing/software articles to the commercial custom software service page.",
    relevanceScore: 0.88,
  },
  {
    sourcePrefix: "/locations/",
    targetPath: "/services/website-development",
    anchorText: "website development services",
    reason: "Ensure local pages link clearly to core website development services.",
    relevanceScore: 0.85,
  },
  {
    sourcePrefix: "/work/",
    targetPath: "/services/website-development",
    anchorText: "website development",
    reason: "Connect portfolio proof to commercial service conversion page.",
    relevanceScore: 0.84,
  },
];

export function analyzeInternalLinking(
  pages: CrawledPage[],
  config: AutopilotConfig
): InternalLinkSuggestion[] {
  const suggestions: InternalLinkSuggestion[] = [];
  const pageByPath = new Map(pages.map((p) => [p.path, p]));
  const perPageCount = new Map<string, number>();
  const modifiedPages = new Set<string>();

  for (const page of pages) {
    if (page.status !== 200) continue;

    // 1. Orphan page recovery suggestion from homepage or directory
    if (page.path !== "/" && page.inboundLinks === 0) {
      const parentPath = page.path.startsWith("/services/")
        ? "/services"
        : page.path.startsWith("/locations/")
          ? "/locations"
          : page.path.startsWith("/blog/")
            ? "/blog"
            : "/";
      const parent = pageByPath.get(parentPath);
      if (parent && parent.status === 200 && !parent.outboundLinks.includes(page.url)) {
        suggestions.push({
          sourceUrl: parent.url,
          targetUrl: page.url,
          anchorText: page.h1Text || page.path,
          relevanceScore: 0.95,
          reason: `Orphan page (${page.path}) has 0 inbound internal links.`,
          safeAutoEligible: false,
          applied: false,
        });
      }
    }

    // 2. Semantic rule suggestions respecting per-page and per-cycle limits
    for (const rule of SEMANTIC_RULES) {
      if (!page.path.startsWith(rule.sourcePrefix)) continue;
      const target = pageByPath.get(rule.targetPath);
      if (!target || target.status !== 200 || !target.indexable) continue;
      if (page.outboundLinks.includes(target.url)) continue;

      const currentForPage = perPageCount.get(page.url) ?? 0;
      const withinPageLimit = currentForPage < config.maxInternalLinksPerPage;
      const withinCycleLimit =
        modifiedPages.has(page.url) || modifiedPages.size < config.maxModifiedPagesPerCycle;

      const safeAutoEligible =
        withinPageLimit &&
        withinCycleLimit &&
        config.mode === "safe_auto" &&
        target.canonicalUrl === target.url;

      if (withinPageLimit) {
        perPageCount.set(page.url, currentForPage + 1);
        modifiedPages.add(page.url);
        suggestions.push({
          sourceUrl: page.url,
          targetUrl: target.url,
          anchorText: rule.anchorText,
          relevanceScore: rule.relevanceScore,
          reason: rule.reason,
          safeAutoEligible,
          applied: false,
        });
      }
    }
  }

  return suggestions.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
