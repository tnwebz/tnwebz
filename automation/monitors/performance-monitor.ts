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

export interface PsiReportDetail {
  url: string;
  strategy: "mobile" | "desktop";
  ok: boolean;
  error?: string;
  scores: {
    performance: number | null;
    accessibility: number | null;
    bestPractices: number | null;
    seo: number | null;
  };
  labMetrics: {
    lcpMs: number | null;
    cls: number | null;
    fcpMs: number | null;
    tbtMs: number | null;
    speedIndexMs: number | null;
  };
  fieldCrux: {
    available: boolean;
    lcpMs: number | null;
    inpMs: number | null;
    cls: number | null;
    fcpMs: number | null;
  };
  topOpportunities: { id: string; title: string; savingsMs: number | null; displayValue: string | null }[];
}

export async function runSinglePsiCheck(
  targetUrl: string,
  strategy: "mobile" | "desktop",
  apiKey: string,
  timeoutMs = 60000
): Promise<PsiReportDetail> {
  if (!apiKey) {
    return {
      url: targetUrl,
      strategy,
      ok: false,
      error: "PSI_API_KEY not configured",
      scores: { performance: null, accessibility: null, bestPractices: null, seo: null },
      labMetrics: { lcpMs: null, cls: null, fcpMs: null, tbtMs: null, speedIndexMs: null },
      fieldCrux: { available: false, lcpMs: null, inpMs: null, cls: null, fcpMs: null },
      topOpportunities: [],
    };
  }

  const endpoint =
    `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(targetUrl)}` +
    `&strategy=${strategy}&category=performance&category=accessibility&category=best-practices&category=seo`;

  const res = await fetchWithRetry(endpoint, {
    headers: { "x-goog-api-key": apiKey },
    timeoutMs: Math.max(timeoutMs, 60000),
    retries: 1,
  });

  if (!res.ok) {
    return {
      url: targetUrl,
      strategy,
      ok: false,
      error: `PageSpeed Insights API returned HTTP ${res.status}`,
      scores: { performance: null, accessibility: null, bestPractices: null, seo: null },
      labMetrics: { lcpMs: null, cls: null, fcpMs: null, tbtMs: null, speedIndexMs: null },
      fieldCrux: { available: false, lcpMs: null, inpMs: null, cls: null, fcpMs: null },
      topOpportunities: [],
    };
  }

  const data = (await res.json()) as {
    lighthouseResult?: {
      audits?: Record<
        string,
        {
          id?: string;
          title?: string;
          numericValue?: number;
          displayValue?: string;
          details?: { type?: string; overallSavingsMs?: number };
        }
      >;
      categories?: {
        performance?: { score?: number };
        accessibility?: { score?: number };
        "best-practices"?: { score?: number };
        seo?: { score?: number };
      };
    };
    loadingExperience?: {
      metrics?: Record<string, { percentile?: number }>;
    };
  };

  const cats = data.lighthouseResult?.categories ?? {};
  const toPct = (s?: number) => (typeof s === "number" ? Math.round(s * 100) : null);
  const audits = data.lighthouseResult?.audits ?? {};

  const opportunities = Object.entries(audits)
    .filter(([, a]) => a.details?.type === "opportunity" && (a.details?.overallSavingsMs ?? 0) > 0)
    .map(([id, a]) => ({
      id,
      title: a.title || id,
      savingsMs: a.details?.overallSavingsMs ? Math.round(a.details.overallSavingsMs) : null,
      displayValue: a.displayValue ?? null,
    }))
    .sort((a, b) => (b.savingsMs ?? 0) - (a.savingsMs ?? 0))
    .slice(0, 5);

  const crux = data.loadingExperience?.metrics;
  const hasCrux = Boolean(crux && Object.keys(crux).length > 0);

  return {
    url: targetUrl,
    strategy,
    ok: true,
    scores: {
      performance: toPct(cats.performance?.score),
      accessibility: toPct(cats.accessibility?.score),
      bestPractices: toPct(cats["best-practices"]?.score),
      seo: toPct(cats.seo?.score),
    },
    labMetrics: {
      lcpMs: audits["largest-contentful-paint"]?.numericValue
        ? Math.round(audits["largest-contentful-paint"].numericValue)
        : null,
      cls:
        typeof audits["cumulative-layout-shift"]?.numericValue === "number"
          ? Number(audits["cumulative-layout-shift"].numericValue.toFixed(3))
          : null,
      fcpMs: audits["first-contentful-paint"]?.numericValue
        ? Math.round(audits["first-contentful-paint"].numericValue)
        : null,
      tbtMs: audits["total-blocking-time"]?.numericValue
        ? Math.round(audits["total-blocking-time"].numericValue)
        : null,
      speedIndexMs: audits["speed-index"]?.numericValue
        ? Math.round(audits["speed-index"].numericValue)
        : null,
    },
    fieldCrux: hasCrux
      ? {
          available: true,
          lcpMs: crux!["LARGEST_CONTENTFUL_PAINT_MS"]?.percentile ?? null,
          inpMs: crux!["INTERACTION_TO_NEXT_PAINT"]?.percentile ?? null,
          cls:
            crux!["CUMULATIVE_LAYOUT_SHIFT_SCORE"]?.percentile !== undefined
              ? Number((crux!["CUMULATIVE_LAYOUT_SHIFT_SCORE"].percentile / 100).toFixed(3))
              : null,
          fcpMs: crux!["FIRST_CONTENTFUL_PAINT_MS"]?.percentile ?? null,
        }
      : { available: false, lcpMs: null, inpMs: null, cls: null, fcpMs: null },
    topOpportunities: opportunities,
  };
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
        const res = await runSinglePsiCheck(targetUrl, strategy, config.psiApiKey, config.apiTimeoutMs);
        if (!res.ok) continue;

        samples.push({
          url: targetUrl,
          strategy,
          source: "psi_lab",
          lcpMs: res.labMetrics.lcpMs,
          cls: res.labMetrics.cls,
          tbtMs: res.labMetrics.tbtMs,
          fcpMs: res.labMetrics.fcpMs,
          speedIndexMs: res.labMetrics.speedIndexMs,
          accessibilityScore: res.scores.accessibility !== null ? res.scores.accessibility / 100 : null,
          jsTransferKb: null,
        });

        if (res.fieldCrux.available) {
          samples.push({
            url: targetUrl,
            strategy,
            source: "crux_field",
            lcpMs: res.fieldCrux.lcpMs,
            cls: res.fieldCrux.cls,
            tbtMs: res.fieldCrux.inpMs,
            fcpMs: res.fieldCrux.fcpMs,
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
