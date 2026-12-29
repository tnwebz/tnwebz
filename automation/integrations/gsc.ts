import { dirname } from "node:path";
import type { AutopilotConfig, IntegrationStatus } from "../types.ts";
import { getGoogleAccessToken } from "./google-auth.ts";
import { fetchWithRetry } from "../utils/http.ts";

export const MAIN_DOMAIN_PAGE_REGEX = "^https://tnwebz\\.com/";

export interface GscDailyRow {
  date: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscKeywordRow {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscPageRow {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscQueryPageRow {
  query: string;
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscWindowResult {
  windowLabel: string;
  startDate: string;
  endDate: string;
  // Independent aggregate metrics returned directly by Google (never summed from query rows)
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  daily: GscDailyRow[];
  keywords: GscKeywordRow[];
  landingPages: GscPageRow[];
  queries: GscQueryPageRow[];
}

export interface GscInspectionResult {
  url: string;
  verdict: string;
  coverageState: string;
  googleCanonical: string | null;
  userCanonical: string | null;
  lastCrawlTime: string | null;
}

export function normalizeMainDomainUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== "https:" || u.hostname !== "tnwebz.com") {
      return null;
    }
    u.hash = "";
    const pathname = u.pathname === "" || u.pathname === "/" ? "/" : u.pathname;
    return `https://tnwebz.com${pathname}${u.search}`;
  } catch {
    return null;
  }
}

export function isMainDomainUrl(url: string): boolean {
  return normalizeMainDomainUrl(url) !== null;
}

function isoDateDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

interface RawSearchAnalyticsRow {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

async function queryGscDataset(
  encodedProp: string,
  token: string,
  bodyBase: Record<string, unknown>,
  timeoutMs: number,
  retryLimit: number,
  maxPages = 4
): Promise<RawSearchAnalyticsRow[]> {
  const all: RawSearchAnalyticsRow[] = [];
  const rowLimit = 500;
  let startRow = 0;

  for (let p = 0; p < maxPages; p++) {
    const res = await fetchWithRetry(
      `https://www.googleapis.com/webmasters/v3/sites/${encodedProp}/searchAnalytics/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...bodyBase,
          aggregationType: "byPage",
          dimensionFilterGroups: [
            {
              filters: [
                {
                  dimension: "page",
                  operator: "includingRegex",
                  expression: MAIN_DOMAIN_PAGE_REGEX,
                },
              ],
            },
          ],
          rowLimit,
          startRow,
        }),
        timeoutMs,
        retries: retryLimit,
      }
    );

    if (!res.ok) {
      throw new Error(`GSC query failed with HTTP ${res.status}`);
    }

    const data = (await res.json()) as { rows?: RawSearchAnalyticsRow[] };
    const rows = data.rows || [];
    all.push(...rows);
    if (rows.length < rowLimit) break;
    startRow += rowLimit;
  }

  return all;
}

export async function verifyGscPropertyAccess(
  config: AutopilotConfig
): Promise<{ ok: boolean; permissionLevel?: string; reason?: string }> {
  const auth = await getGoogleAccessToken(
    config.googleServiceAccountKeyPath,
    ["https://www.googleapis.com/auth/webmasters.readonly"],
    config.apiTimeoutMs,
    dirname(config.dbPath)
  );
  if (!auth.token) {
    return { ok: false, reason: auth.reason };
  }
  const encodedProp = encodeURIComponent(config.gscPropertyUrl);
  const res = await fetchWithRetry(
    `https://www.googleapis.com/webmasters/v3/sites/${encodedProp}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${auth.token}` },
      timeoutMs: config.apiTimeoutMs,
      retries: 1,
    }
  );
  if (!res.ok) {
    return { ok: false, reason: `Property verification failed with HTTP ${res.status}` };
  }
  const data = (await res.json()) as { permissionLevel?: string };
  return { ok: true, permissionLevel: data.permissionLevel || "verified" };
}

export async function fetchSitemapUrlsForInspection(
  siteUrl: string,
  timeoutMs = 10000
): Promise<string[]> {
  const cleanSite = siteUrl.replace(/\/+$/, "");
  const res = await fetchWithRetry(`${cleanSite}/sitemap.xml`, { timeoutMs, retries: 1 });
  if (!res.ok) return [];
  const xml = await res.text();
  const urls = new Set<string>();
  for (const m of xml.matchAll(/<loc>(.*?)<\/loc>/gi)) {
    const normalized = normalizeMainDomainUrl(m[1]);
    if (normalized) urls.add(normalized);
  }
  return Array.from(urls);
}

export async function inspectUrlsBatch(
  config: AutopilotConfig,
  urls: string[],
  maxInspect = 60
): Promise<GscInspectionResult[]> {
  const auth = await getGoogleAccessToken(
    config.googleServiceAccountKeyPath,
    ["https://www.googleapis.com/auth/webmasters.readonly"],
    config.apiTimeoutMs,
    dirname(config.dbPath)
  );
  if (!auth.token) return [];

  const normalizedUnique = Array.from(
    new Set(urls.map(normalizeMainDomainUrl).filter((u): u is string => u !== null))
  ).slice(0, maxInspect);

  const inspections: GscInspectionResult[] = [];
  for (const url of normalizedUnique) {
    try {
      const res = await fetchWithRetry(
        "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${auth.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            inspectionUrl: url,
            siteUrl: config.gscPropertyUrl,
          }),
          timeoutMs: config.apiTimeoutMs,
          retries: 1,
        }
      );
      if (!res.ok) {
        inspections.push({
          url,
          verdict: "FAILED",
          coverageState: `HTTP ${res.status}`,
          googleCanonical: null,
          userCanonical: null,
          lastCrawlTime: null,
        });
        continue;
      }
      const body = (await res.json()) as {
        inspectionResult?: {
          indexStatusResult?: {
            verdict?: string;
            coverageState?: string;
            googleCanonical?: string;
            userCanonical?: string;
            lastCrawlTime?: string;
          };
        };
      };
      const idx = body.inspectionResult?.indexStatusResult;
      inspections.push({
        url,
        verdict: idx?.verdict || "UNKNOWN",
        coverageState: idx?.coverageState || "Unknown",
        googleCanonical: idx?.googleCanonical || null,
        userCanonical: idx?.userCanonical || null,
        lastCrawlTime: idx?.lastCrawlTime || null,
      });
    } catch (err) {
      inspections.push({
        url,
        verdict: "FAILED",
        coverageState: err instanceof Error ? err.message : String(err),
        googleCanonical: null,
        userCanonical: null,
        lastCrawlTime: null,
      });
    }
  }
  return inspections;
}

export async function runGscSync(
  config: AutopilotConfig,
  inspectUrls: string[] = [],
  options: { maxInspect?: number } = {}
): Promise<{
  status: IntegrationStatus;
  reason?: string;
  windows: GscWindowResult[];
  queries: GscQueryPageRow[];
  inspections: GscInspectionResult[];
}> {
  const auth = await getGoogleAccessToken(
    config.googleServiceAccountKeyPath,
    ["https://www.googleapis.com/auth/webmasters.readonly"],
    config.apiTimeoutMs,
    dirname(config.dbPath)
  );

  if (!auth.token) {
    return { status: "UNCONFIGURED", reason: auth.reason, windows: [], queries: [], inspections: [] };
  }

  const encodedProp = encodeURIComponent(config.gscPropertyUrl);
  const windowsDef = [
    { label: "last_7d", start: isoDateDaysAgo(9), end: isoDateDaysAgo(3) },
    { label: "prev_7d", start: isoDateDaysAgo(16), end: isoDateDaysAgo(10) },
    { label: "last_28d", start: isoDateDaysAgo(30), end: isoDateDaysAgo(3) },
    { label: "prev_28d", start: isoDateDaysAgo(58), end: isoDateDaysAgo(31) },
    { label: "last_90d", start: isoDateDaysAgo(92), end: isoDateDaysAgo(3) },
  ];

  const windows: GscWindowResult[] = [];
  try {
    for (const w of windowsDef) {
      // 1. Overall aggregate performance (NO query/page dimensions; never summed from keyword rows)
      const overallRows = await queryGscDataset(
        encodedProp,
        auth.token,
        { startDate: w.start, endDate: w.end },
        config.apiTimeoutMs,
        config.retryLimit,
        1
      );
      const agg = overallRows[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 };

      // 2. Daily performance trends
      const dailyRaw = await queryGscDataset(
        encodedProp,
        auth.token,
        { startDate: w.start, endDate: w.end, dimensions: ["date"] },
        config.apiTimeoutMs,
        config.retryLimit,
        1
      );
      const daily: GscDailyRow[] = dailyRaw.map((r) => ({
        date: r.keys?.[0] || "",
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: Number((r.ctr * 100).toFixed(2)),
        position: Number(r.position.toFixed(2)),
      }));

      // 3. Individual keyword performance
      const kwRaw = await queryGscDataset(
        encodedProp,
        auth.token,
        { startDate: w.start, endDate: w.end, dimensions: ["query"] },
        config.apiTimeoutMs,
        config.retryLimit
      );
      const keywords: GscKeywordRow[] = kwRaw.map((r) => ({
        query: r.keys?.[0] || "",
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: Number((r.ctr * 100).toFixed(2)),
        position: Number(r.position.toFixed(2)),
      }));

      // 4. Individual landing page performance
      const pageRaw = await queryGscDataset(
        encodedProp,
        auth.token,
        { startDate: w.start, endDate: w.end, dimensions: ["page"] },
        config.apiTimeoutMs,
        config.retryLimit
      );
      const landingPages: GscPageRow[] = pageRaw
        .filter((r) => isMainDomainUrl(r.keys?.[0] || ""))
        .map((r) => ({
          page: r.keys?.[0] || "",
          clicks: r.clicks,
          impressions: r.impressions,
          ctr: Number((r.ctr * 100).toFixed(2)),
          position: Number(r.position.toFixed(2)),
        }));

      // 5. Query-page combinations
      const qpRaw = await queryGscDataset(
        encodedProp,
        auth.token,
        { startDate: w.start, endDate: w.end, dimensions: ["query", "page"] },
        config.apiTimeoutMs,
        config.retryLimit
      );
      const queries: GscQueryPageRow[] = qpRaw
        .filter((r) => isMainDomainUrl(r.keys?.[1] || ""))
        .map((r) => ({
          query: r.keys?.[0] || "",
          page: r.keys?.[1] || "",
          clicks: r.clicks,
          impressions: r.impressions,
          ctr: r.ctr,
          position: r.position,
        }));

      windows.push({
        windowLabel: w.label,
        startDate: w.start,
        endDate: w.end,
        clicks: agg.clicks,
        impressions: agg.impressions,
        ctr: Number((agg.ctr * 100).toFixed(2)),
        position: Number(agg.position.toFixed(2)),
        daily,
        keywords,
        landingPages,
        queries,
      });
    }

    const inspections = await inspectUrlsBatch(config, inspectUrls, options.maxInspect ?? 60);

    const last28 = windows.find((w) => w.windowLabel === "last_28d")?.queries ?? [];
    return { status: "CONFIGURED", windows, queries: last28, inspections };
  } catch (err) {
    return {
      status: "ERROR",
      reason: err instanceof Error ? err.message : String(err),
      windows,
      queries: [],
      inspections: [],
    };
  }
}
