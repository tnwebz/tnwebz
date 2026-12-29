import type { CrawledPage } from "../types.ts";

export type PriorityGroup = "P1" | "P2" | "P3" | "P4";

const P2_LOCATION_PATHS = new Set([
  "/locations/chengalpattu",
  "/locations/chennai",
  "/locations/guduvancheri",
  "/locations/maraimalai-nagar",
  "/locations/singaperumal-koil",
  "/locations/tambaram",
  "/locations/urapakkam",
  "/locations/omr",
  "/locations/siruseri",
  "/locations/kelambakkam",
]);

export function assignPriorityGroup(urlOrPath: string): PriorityGroup {
  let pathname = urlOrPath;
  if (urlOrPath.startsWith("http")) {
    try {
      pathname = new URL(urlOrPath).pathname;
    } catch {
      pathname = urlOrPath;
    }
  }
  const normalized = pathname.replace(/\/+$/, "") || "/";

  if (
    normalized === "/" ||
    normalized === "/services" ||
    normalized.startsWith("/services/") ||
    normalized === "/pricing"
  ) {
    return "P1";
  }

  if (P2_LOCATION_PATHS.has(normalized)) {
    return "P2";
  }

  if (
    normalized === "/about" ||
    normalized === "/contact" ||
    normalized === "/faq" ||
    normalized === "/portfolio" ||
    normalized === "/blog" ||
    normalized.startsWith("/blog/") ||
    normalized.startsWith("/work/")
  ) {
    return "P3";
  }

  return "P4";
}

export function selectInspectionQueue(
  urls: string[],
  lastCheckedByUrl: Map<string, string>,
  maxPerCycle = 20
): string[] {
  const rank: Record<PriorityGroup, number> = { P1: 1, P2: 2, P3: 3, P4: 4 };

  const sorted = [...urls].sort((a, b) => {
    const pA = rank[assignPriorityGroup(a)];
    const pB = rank[assignPriorityGroup(b)];
    if (pA !== pB) return pA - pB;

    const checkedA = lastCheckedByUrl.get(a) ?? "";
    const checkedB = lastCheckedByUrl.get(b) ?? "";
    return checkedA.localeCompare(checkedB);
  });

  return sorted.slice(0, maxPerCycle);
}

export interface ManualInspectionChecklistItem {
  priority: PriorityGroup;
  url: string;
  inSitemap: boolean;
  indexable: boolean;
  action: string;
}

export function buildManualInspectionChecklist(
  pages: CrawledPage[]
): ManualInspectionChecklistItem[] {
  const rank: Record<PriorityGroup, number> = { P1: 1, P2: 2, P3: 3, P4: 4 };
  return pages
    .filter((p) => p.status >= 200 && p.status < 300)
    .map((p) => {
      const priority = assignPriorityGroup(p.path);
      return {
        priority,
        url: p.url,
        inSitemap: p.inSitemap,
        indexable: p.indexable,
        action: p.indexable
          ? "Inspect in GSC -> Live Test -> Request Indexing if not indexed"
          : "Resolve noindex directive before requesting indexing",
      };
    })
    .sort((a, b) => rank[a.priority] - rank[b.priority]);
}
