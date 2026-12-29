import type { AutopilotConfig, IntegrationStatus } from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import { fetchWithRetry } from "../utils/http.ts";
import { normalizeMainDomainUrl } from "./gsc.ts";

export interface BingQueryRow {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  ctrAnomaly: boolean;
  avgImpressionPosition: number | null;
  bucketsCount: number;
}

export interface BingPageRow {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  ctrAnomaly: boolean;
  bucketsCount: number;
}

export interface BingFeedStatus {
  url: string;
  status: string;
  urlCount: number;
  lastCrawled: string | null;
}

export interface BingCrawlSummary {
  latestDate: string | null;
  crawledPages: number;
  inIndex: number;
  inIndexNote: string;
  crawlErrors: number;
  code2xx: number;
  code4xx: number;
  code5xx: number;
}

export interface BingSyncResult {
  status: IntegrationStatus;
  reason?: string;
  siteUrl: string;
  siteVerified: boolean;
  reportingPeriod: { startDate: string | null; endDate: string | null };
  rawQueryRowsCount: number;
  queryStatsCount: number;
  totalClicks: number;
  totalImpressions: number;
  ctr: number;
  topQueries: BingQueryRow[];
  topPages: BingPageRow[];
  anomalies: string[];
  crawlStats: BingCrawlSummary | null;
  sitemaps: BingFeedStatus[];
  backlinkCount: number | null;
  backlinkStatus: "AVAILABLE" | "ZERO_REPORTED" | "UNAVAILABLE";
  aiCitationMetrics: "UNAVAILABLE";
}

function parseBingDate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const m = raw.match(/\/Date\((\d+)/);
  if (m) {
    return new Date(Number(m[1])).toISOString().slice(0, 10);
  }
  return raw;
}

async function bingGetJson<T>(
  method: string,
  siteUrl: string,
  apiKey: string,
  timeoutMs: number,
  retries: number,
  includeSiteParam = true
): Promise<{ ok: boolean; status: number; data?: T }> {
  const qs = includeSiteParam
    ? `siteUrl=${encodeURIComponent(siteUrl)}&apikey=${encodeURIComponent(apiKey)}`
    : `apikey=${encodeURIComponent(apiKey)}`;
  const endpoint = `https://ssl.bing.com/webmaster/api.svc/json/${method}?${qs}`;
  const res = await fetchWithRetry(endpoint, { timeoutMs, retries });
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const data = (await res.json()) as T;
  return { ok: true, status: res.status, data };
}

export async function runBingSync(config: AutopilotConfig): Promise<BingSyncResult> {
  const siteUrl = "https://tnwebz.com/";
  const emptyBase: BingSyncResult = {
    status: "UNCONFIGURED",
    siteUrl,
    siteVerified: false,
    reportingPeriod: { startDate: null, endDate: null },
    rawQueryRowsCount: 0,
    queryStatsCount: 0,
    totalClicks: 0,
    totalImpressions: 0,
    ctr: 0,
    topQueries: [],
    topPages: [],
    anomalies: [],
    crawlStats: null,
    sitemaps: [],
    backlinkCount: null,
    backlinkStatus: "UNAVAILABLE",
    aiCitationMetrics: "UNAVAILABLE",
  };

  if (!config.bingApiKey) {
    return { ...emptyBase, reason: "BING_WEBMASTER_API_KEY not configured" };
  }

  try {
    const sitesRes = await bingGetJson<{ d?: { Url?: string }[] }>(
      "GetUserSites",
      siteUrl,
      config.bingApiKey,
      config.apiTimeoutMs,
      config.retryLimit,
      false
    );
    if (!sitesRes.ok) {
      return {
        ...emptyBase,
        status: "ERROR",
        reason: `Bing API authentication failed (HTTP ${sitesRes.status})`,
      };
    }

    const authorizedSites = (sitesRes.data?.d ?? []).map((s) => s.Url || "");
    const matchedSite = authorizedSites.find((u) => normalizeMainDomainUrl(u) === "https://tnwebz.com/");
    const effectiveSite = matchedSite || siteUrl;
    const siteVerified = Boolean(matchedSite);

    const anomalies: string[] = [];
    const seenDates: string[] = [];

    // 1. Independent site-wide traffic totals (never summed from keyword rows)
    let totalClicks = 0;
    let totalImpressions = 0;
    const trafficRes = await bingGetJson<{
      d?: { Clicks?: number; Impressions?: number; Date?: string }[];
    }>("GetRankAndTrafficStats", effectiveSite, config.bingApiKey, config.apiTimeoutMs, 1);
    if (trafficRes.ok && Array.isArray(trafficRes.data?.d)) {
      for (const r of trafficRes.data.d) {
        const dt = parseBingDate(r.Date);
        if (dt) seenDates.push(dt);
        totalClicks += r.Clicks ?? 0;
        totalImpressions += r.Impressions ?? 0;
      }
    }

    // 2. Aggregated keyword performance (preserve raw rows & flag CTR > 100%)
    const queryRes = await bingGetJson<{
      d?: {
        Date?: string;
        Query?: string;
        Clicks?: number;
        Impressions?: number;
        AvgImpressionPosition?: number;
      }[];
    }>("GetQueryStats", effectiveSite, config.bingApiKey, config.apiTimeoutMs, 1);
    const rawQueries = Array.isArray(queryRes.data?.d) ? queryRes.data.d : [];
    const qAgg = new Map<
      string,
      { clicks: number; impressions: number; weightedPos: number; posImpressions: number; buckets: number }
    >();

    for (const q of rawQueries) {
      const dt = parseBingDate(q.Date);
      if (dt) seenDates.push(dt);
      const key = (q.Query || "").trim();
      if (!key) continue;
      const clicks = q.Clicks ?? 0;
      const impressions = q.Impressions ?? 0;
      if (clicks > impressions && impressions > 0) {
        anomalies.push(`Query "${key}" on ${dt ?? "unknown"} reported clicks (${clicks}) > impressions (${impressions})`);
      }
      const prev = qAgg.get(key) ?? { clicks: 0, impressions: 0, weightedPos: 0, posImpressions: 0, buckets: 0 };
      prev.clicks += clicks;
      prev.impressions += impressions;
      if (typeof q.AvgImpressionPosition === "number" && impressions > 0) {
        prev.weightedPos += q.AvgImpressionPosition * impressions;
        prev.posImpressions += impressions;
      }
      prev.buckets += 1;
      qAgg.set(key, prev);
    }

    const topQueries: BingQueryRow[] = Array.from(qAgg.entries())
      .map(([query, v]) => {
        const ctr = v.impressions > 0 ? Number(((v.clicks / v.impressions) * 100).toFixed(2)) : 0;
        return {
          query,
          clicks: v.clicks,
          impressions: v.impressions,
          ctr,
          ctrAnomaly: v.clicks > v.impressions,
          avgImpressionPosition:
            v.posImpressions > 0 ? Number((v.weightedPos / v.posImpressions).toFixed(2)) : null,
          bucketsCount: v.buckets,
        };
      })
      .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks)
      .slice(0, 15);

    // 3. Aggregated main-domain landing page performance (strict host match via URL API)
    const pageRes = await bingGetJson<{
      d?: { Date?: string; Query?: string; Clicks?: number; Impressions?: number }[];
    }>("GetPageStats", effectiveSite, config.bingApiKey, config.apiTimeoutMs, 1);
    const rawPages = Array.isArray(pageRes.data?.d) ? pageRes.data.d : [];
    const pAgg = new Map<string, { clicks: number; impressions: number; buckets: number }>();

    for (const p of rawPages) {
      const norm = normalizeMainDomainUrl(p.Query || "");
      if (!norm) continue;
      const dt = parseBingDate(p.Date);
      if (dt) seenDates.push(dt);
      const clicks = p.Clicks ?? 0;
      const impressions = p.Impressions ?? 0;
      if (clicks > impressions && impressions > 0) {
        anomalies.push(`Page "${norm}" on ${dt ?? "unknown"} reported clicks (${clicks}) > impressions (${impressions}; raw CTR ${((clicks / impressions) * 100).toFixed(1)}%)`);
      }
      const prev = pAgg.get(norm) ?? { clicks: 0, impressions: 0, buckets: 0 };
      prev.clicks += clicks;
      prev.impressions += impressions;
      prev.buckets += 1;
      pAgg.set(norm, prev);
    }

    const topPages: BingPageRow[] = Array.from(pAgg.entries())
      .map(([page, v]) => ({
        page,
        clicks: v.clicks,
        impressions: v.impressions,
        ctr: v.impressions > 0 ? Number(((v.clicks / v.impressions) * 100).toFixed(2)) : 0,
        ctrAnomaly: v.clicks > v.impressions,
        bucketsCount: v.buckets,
      }))
      .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks)
      .slice(0, 15);

    // 4. Crawl & indexing stats
    let crawlStats: BingCrawlSummary | null = null;
    const crawlRes = await bingGetJson<{
      d?: {
        Date?: string;
        CrawledPages?: number;
        InIndex?: number;
        CrawlErrors?: number;
        Code2xx?: number;
        Code4xx?: number;
        Code5xx?: number;
      }[];
    }>("GetCrawlStats", effectiveSite, config.bingApiKey, config.apiTimeoutMs, 1);
    if (crawlRes.ok && Array.isArray(crawlRes.data?.d) && crawlRes.data.d.length > 0) {
      const latest = crawlRes.data.d[crawlRes.data.d.length - 1];
      crawlStats = {
        latestDate: parseBingDate(latest.Date),
        crawledPages: latest.CrawledPages ?? 0,
        inIndex: latest.InIndex ?? 0,
        inIndexNote:
          "Bing InIndex reflects all URLs indexed across the domain property (including subdomains/historical URLs), not just the 54 sitemap pages.",
        crawlErrors: latest.CrawlErrors ?? 0,
        code2xx: latest.Code2xx ?? 0,
        code4xx: latest.Code4xx ?? 0,
        code5xx: latest.Code5xx ?? 0,
      };
    }

    // 5. Sitemaps
    const feedRes = await bingGetJson<{
      d?: { Url?: string; Status?: string; UrlCount?: number; LastCrawled?: string }[];
    }>("GetFeeds", effectiveSite, config.bingApiKey, config.apiTimeoutMs, 1);
    const sitemaps: BingFeedStatus[] = (Array.isArray(feedRes.data?.d) ? feedRes.data.d : [])
      .filter((f) => normalizeMainDomainUrl(f.Url || "") !== null)
      .map((f) => ({
        url: f.Url || "",
        status: f.Status || "Unknown",
        urlCount: f.UrlCount ?? 0,
        lastCrawled: parseBingDate(f.LastCrawled),
      }));

    // 6. Backlinks (distinguish unavailable from genuine zero)
    let backlinkCount: number | null = null;
    let backlinkStatus: BingSyncResult["backlinkStatus"] = "UNAVAILABLE";
    const linkRes = await bingGetJson<{ d?: { TotalPages?: number; Links?: unknown[] } }>(
      "GetLinkCounts",
      effectiveSite,
      config.bingApiKey,
      config.apiTimeoutMs,
      1
    );
    if (linkRes.ok && linkRes.data?.d) {
      if (typeof linkRes.data.d.TotalPages === "number") {
        backlinkCount = linkRes.data.d.TotalPages;
        backlinkStatus = backlinkCount === 0 ? "ZERO_REPORTED" : "AVAILABLE";
      } else if (Array.isArray(linkRes.data.d.Links)) {
        backlinkCount = linkRes.data.d.Links.length;
        backlinkStatus = backlinkCount === 0 ? "ZERO_REPORTED" : "AVAILABLE";
      }
    }

    seenDates.sort();
    return {
      status: "CONFIGURED",
      siteUrl: effectiveSite,
      siteVerified,
      reportingPeriod: {
        startDate: seenDates[0] ?? null,
        endDate: seenDates[seenDates.length - 1] ?? null,
      },
      rawQueryRowsCount: rawQueries.length,
      queryStatsCount: qAgg.size,
      totalClicks,
      totalImpressions,
      ctr: totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0,
      topQueries,
      topPages,
      anomalies,
      crawlStats,
      sitemaps,
      backlinkCount,
      backlinkStatus,
      aiCitationMetrics: "UNAVAILABLE",
      reason: siteVerified ? undefined : "https://tnwebz.com/ not found in GetUserSites response",
    };
  } catch (err) {
    return {
      ...emptyBase,
      status: "ERROR",
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

export function filterEligibleIndexNowUrls(
  db: AutopilotDatabase,
  siteId: string,
  candidates: { url: string; contentFingerprint: string }[]
): { eligible: { url: string; contentFingerprint: string }[]; skippedDuplicate: number; skippedIneligible: number } {
  const prevRows = db.db
    .prepare(
      `SELECT url, content_fingerprint FROM indexnow_submissions
       WHERE site_id = ? AND dry_run = 0
       AND id IN (SELECT MAX(id) FROM indexnow_submissions WHERE site_id = ? AND dry_run = 0 GROUP BY url)`
    )
    .all(siteId, siteId) as { url: string; content_fingerprint: string }[];
  const lastFpByUrl = new Map(prevRows.map((r) => [r.url, r.content_fingerprint]));

  const eligible: { url: string; contentFingerprint: string }[] = [];
  const seen = new Set<string>();
  let skippedDuplicate = 0;
  let skippedIneligible = 0;

  for (const item of candidates) {
    const norm = normalizeMainDomainUrl(item.url);
    if (!norm) {
      skippedIneligible += 1;
      continue;
    }
    const parsed = new URL(norm);
    if (parsed.pathname.startsWith("/api/") || parsed.pathname.startsWith("/admin")) {
      skippedIneligible += 1;
      continue;
    }
    if (seen.has(norm) || lastFpByUrl.get(norm) === item.contentFingerprint) {
      skippedDuplicate += 1;
      continue;
    }
    seen.add(norm);
    eligible.push({ url: norm, contentFingerprint: item.contentFingerprint });
  }

  return { eligible, skippedDuplicate, skippedIneligible };
}

export async function submitIndexNowBatch(
  config: AutopilotConfig,
  changedUrls: string[]
): Promise<{
  submittedCount: number;
  dryRun: boolean;
  httpStatus: number | null;
  status: string;
}> {
  if (changedUrls.length === 0) {
    return { submittedCount: 0, dryRun: true, httpStatus: null, status: "NO_CHANGES" };
  }

  const eligible = changedUrls.filter((u) => {
    try {
      const parsed = new URL(u);
      return (
        parsed.protocol === "https:" &&
        parsed.hostname === "tnwebz.com" &&
        !parsed.pathname.startsWith("/api/") &&
        !parsed.pathname.startsWith("/admin")
      );
    } catch {
      return false;
    }
  });

  if (eligible.length === 0) {
    return { submittedCount: 0, dryRun: true, httpStatus: null, status: "NO_ELIGIBLE_URLS" };
  }

  const shouldSubmitLive = !config.dryRun && config.indexnowSubmit && Boolean(config.indexnowKey);
  if (!shouldSubmitLive) {
    return {
      submittedCount: eligible.length,
      dryRun: true,
      httpStatus: null,
      status: "DRY_RUN_SKIPPED",
    };
  }

  const payload = {
    host: config.siteId,
    key: config.indexnowKey,
    keyLocation: `${config.siteUrl}/${config.indexnowKey}.txt`,
    urlList: eligible,
  };

  const res = await fetchWithRetry("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
    timeoutMs: config.apiTimeoutMs,
    retries: 2,
  });

  return {
    submittedCount: eligible.length,
    dryRun: false,
    httpStatus: res.status,
    status: res.ok ? "SUBMITTED" : `HTTP_${res.status}`,
  };
}
