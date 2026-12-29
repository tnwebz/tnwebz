import type { AutopilotConfig, CrawledPage } from "../types.ts";
import { fetchWithRetry } from "../utils/http.ts";

export const REPRESENTATIVE_ROUTES = [
  "/",
  "/services/website-development",
  "/services/custom-software-development",
  "/locations/chengalpattu",
  "/locations/chennai",
  "/portfolio",
  "/work/photo-studio",
  "/blog",
  "/pricing",
];

export interface PerformanceSample {
  url: string;
  strategy: "mobile" | "desktop" | "local";
  source: "psi_lab" | "crux_field" | "local_timing";
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  fcpMs: number | null;
  speedIndexMs: number | null;
  accessibilityScore: number | null;
  jsTransferKb: number | null;
}

export function shouldSamplePsi(
  lastPsiSampleIso: string | null,
  intervalDays: number,
  nowMs = Date.now()
): boolean {
  if (!lastPsiSampleIso) return true;
  const lastMs = Date.parse(lastPsiSampleIso);
  if (Number.isNaN(lastMs)) return true;
  return nowMs - lastMs >= intervalDays * 24 * 60 * 60 * 1000;
}

export async function runPerformanceMonitor(
  config: AutopilotConfig,
  crawledPages: CrawledPage[],
  lastPsiSampleIso: string | null
): Promise<{
  samples: PerformanceSample[];
  psiRan: boolean;
  note: string;
}> {
  const samples: PerformanceSample[] = [];
  const baseUrl = config.siteUrl.replace(/\/+$/, "");

  // Always record local timing observations for representative routes
  const pageByPath = new Map(crawledPages.map((p) => [p.path, p]));
  for (const route of REPRESENTATIVE_ROUTES) {
    const page = pageByPath.get(route);
    if (page) {
      samples.push({
        url: page.url,
        strategy: "local",
        source: "local_timing",
        lcpMs: null,
        cls: null,
        tbtMs: null,
        fcpMs: page.responseTimeMs,
        speedIndexMs: null,
        accessibilityScore: null,
        jsTransferKb: null,
      });
    }
  }

  if (!config.psiApiKey) {
    return {
      samples,
      psiRan: false,
      note: "PageSpeed Insights API key not configured; recorded local HTTP timing only.",
    };
  }

  if (!shouldSamplePsi(lastPsiSampleIso, config.psiSampleIntervalDays)) {
    return {
      samples,
      psiRan: false,
      note: `PSI sampling skipped (interval ${config.psiSampleIntervalDays} days not elapsed).`,
    };
  }

  if (config.dryRun) {
    return {
      samples,
      psiRan: false,
      note: "PSI API call skipped in dry-run mode.",
    };
  }

  for (const route of REPRESENTATIVE_ROUTES) {
    const targetUrl = `${baseUrl}${route}`;
    for (const strategy of ["mobile", "desktop"] as const) {
      try {
        const endpoint =
          `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(targetUrl)}` +
          `&strategy=${strategy}&category=performance&category=accessibility&key=${encodeURIComponent(config.psiApiKey)}`;
        const res = await fetchWithRetry(endpoint, {
          timeoutMs: Math.max(config.apiTimeoutMs, 30000),
          retries: 1,
        });
        if (!res.ok) continue;

        const data = (await res.json()) as {
          lighthouseResult?: {
            audits?: Record<string, { numericValue?: number }>;
            categories?: { accessibility?: { score?: number } };
          };
          loadingExperience?: {
            metrics?: Record<string, { percentile?: number }>;
          };
        };

        const audits = data.lighthouseResult?.audits ?? {};
        samples.push({
          url: targetUrl,
          strategy,
          source: "psi_lab",
          lcpMs: audits["largest-contentful-paint"]?.numericValue ?? null,
          cls: audits["cumulative-layout-shift"]?.numericValue ?? null,
          tbtMs: audits["total-blocking-time"]?.numericValue ?? null,
          fcpMs: audits["first-contentful-paint"]?.numericValue ?? null,
          speedIndexMs: audits["speed-index"]?.numericValue ?? null,
          accessibilityScore:
            data.lighthouseResult?.categories?.accessibility?.score ?? null,
          jsTransferKb: null,
        });

        const crux = data.loadingExperience?.metrics;
        if (crux && Object.keys(crux).length > 0) {
          samples.push({
            url: targetUrl,
            strategy,
            source: "crux_field",
            lcpMs: crux["LARGEST_CONTENTFUL_PAINT_MS"]?.percentile ?? null,
            cls:
              crux["CUMULATIVE_LAYOUT_SHIFT_SCORE"]?.percentile !== undefined
                ? crux["CUMULATIVE_LAYOUT_SHIFT_SCORE"].percentile / 100
                : null,
            tbtMs: crux["INTERACTION_TO_NEXT_PAINT"]?.percentile ?? null,
            fcpMs: crux["FIRST_CONTENTFUL_PAINT_MS"]?.percentile ?? null,
            speedIndexMs: null,
            accessibilityScore: null,
            jsTransferKb: null,
          });
        }
      } catch {
        // Non-blocking per-route PSI failure
      }
    }
  }

  return {
    samples,
    psiRan: true,
    note: `PSI sampled across ${REPRESENTATIVE_ROUTES.length} representative routes.`,
  };
}
