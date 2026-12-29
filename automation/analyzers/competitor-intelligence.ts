import type { AutopilotConfig, CompetitorGapFinding, CrawledPage } from "../types.ts";
import { fetchWithRetry } from "../utils/http.ts";

export interface CompetitorEntry {
  name: string;
  url: string;
  category:
    | "Website development"
    | "Mobile application development"
    | "Custom software"
    | "Billing and inventory software"
    | "Local development agencies";
  knownTopics: string[];
}

export const DEFAULT_COMPETITOR_REGISTRY: CompetitorEntry[] = [
  {
    name: "Regional Chennai Web Agencies",
    url: "https://example-chennai-web-benchmark.invalid",
    category: "Website development",
    knownTopics: ["e-commerce pricing guide", "website maintenance packages", "WordPress vs Next.js"],
  },
  {
    name: "Tamil Nadu Billing Software Providers",
    url: "https://example-billing-benchmark.invalid",
    category: "Billing and inventory software",
    knownTopics: ["GST billing software features", "offline POS sync", "thermal printer setup"],
  },
  {
    name: "Chennai Mobile App Studios",
    url: "https://example-mobile-benchmark.invalid",
    category: "Mobile application development",
    knownTopics: ["Android app cost factors", "Play Store publishing checklist"],
  },
];

export function shouldRunCompetitorCycle(
  lastCompetitorRunIso: string | null,
  intervalDays: number,
  nowMs = Date.now()
): boolean {
  if (!lastCompetitorRunIso) return true;
  const ms = Date.parse(lastCompetitorRunIso);
  if (Number.isNaN(ms)) return true;
  return nowMs - ms >= intervalDays * 24 * 60 * 60 * 1000;
}

export async function runCompetitorIntelligence(
  config: AutopilotConfig,
  crawledPages: CrawledPage[],
  registry: CompetitorEntry[] = DEFAULT_COMPETITOR_REGISTRY
): Promise<{
  snapshots: { name: string; url: string; category: string; status: number | null; title: string }[];
  gaps: CompetitorGapFinding[];
}> {
  const snapshots: { name: string; url: string; category: string; status: number | null; title: string }[] = [];
  const gaps: CompetitorGapFinding[] = [];

  const allSiteText = crawledPages
    .map((p) => `${p.title} ${p.h1Text} ${p.path}`.toLowerCase())
    .join(" ");

  for (const comp of registry) {
    // Skip placeholder/invalid benchmark domains without making external requests
    if (comp.url.endsWith(".invalid") || config.dryRun) {
      snapshots.push({
        name: comp.name,
        url: comp.url,
        category: comp.category,
        status: null,
        title: "(registry baseline)",
      });
    } else {
      try {
        const res = await fetchWithRetry(comp.url, { timeoutMs: config.apiTimeoutMs, retries: 1 });
        const html = res.ok ? await res.text() : "";
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        snapshots.push({
          name: comp.name,
          url: comp.url,
          category: comp.category,
          status: res.status,
          title: titleMatch ? titleMatch[1].trim() : "",
        });
      } catch {
        snapshots.push({
          name: comp.name,
          url: comp.url,
          category: comp.category,
          status: null,
          title: "(unreachable)",
        });
      }
    }

    for (const topic of comp.knownTopics) {
      const tokens = topic.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      const covered = tokens.every((t) => allSiteText.includes(t));
      if (!covered) {
        gaps.push({
          competitorName: comp.name,
          competitorUrl: comp.url,
          category: comp.category,
          gapType: "TOPIC_GAP",
          topic,
          recommendation: `Consider covering "${topic}" using verified TNWebz capabilities and case evidence.`,
        });
      }
    }
  }

  // Genuine TNWebz differentiators
  gaps.push({
    competitorName: "Market Baseline",
    competitorUrl: config.siteUrl,
    category: "Local development agencies",
    gapType: "DIFFERENTIATOR",
    topic: "Transparent one-time pricing (₹7,499 / ₹14,999 / ₹29,999+) with source code handover on Pro & Enterprise",
    recommendation: "Highlight transparent pricing and source-code policy prominently in comparison guides.",
  });

  return { snapshots, gaps };
}
