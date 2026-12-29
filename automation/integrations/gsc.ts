import type { AutopilotConfig, IntegrationStatus } from "../types.ts";
import { getGoogleAccessToken } from "./google-auth.ts";
import { fetchWithRetry } from "../utils/http.ts";

export const MAIN_DOMAIN_PAGE_REGEX = "^https://tnwebz\\.com/";

export interface GscWindowResult {
  windowLabel: string;
  startDate: string;
  endDate: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  queries: { query: string; page: string; clicks: number; impressions: number; ctr: number; position: number }[];
}

export interface GscInspectionResult {
  url: string;
  verdict: string;
  coverageState: string;
  googleCanonical: string | null;
  userCanonical: string | null;
  lastCrawlTime: string | null;
}

export function isMainDomainUrl(url: string): boolean {
  return /^https:\/\/tnwebz\.com\//.test(url);
}

function isoDateDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

export async function runGscSync(
  config: AutopilotConfig,
  inspectUrls: string[] = []
): Promise<{
  status: IntegrationStatus;
  reason?: string;
  windows: GscWindowResult[];
  inspections: GscInspectionResult[];
}> {
  const auth = await getGoogleAccessToken(
    config.googleServiceAccountKeyPath,
    ["https://www.googleapis.com/auth/webmasters.readonly"],
    config.apiTimeoutMs
  );

  if (!auth.token) {
    return { status: "UNCONFIGURED", reason: auth.reason, windows: [], inspections: [] };
  }

  const encodedProp = encodeURIComponent(config.gscPropertyUrl);
  const windowsDef = [
    { label: "last_7d", start: isoDateDaysAgo(9), end: isoDateDaysAgo(3) },
    { label: "prev_7d", start: isoDateDaysAgo(16), end: isoDateDaysAgo(10) },
    { label: "last_28d", start: isoDateDaysAgo(30), end: isoDateDaysAgo(3) },
    { label: "last_90d", start: isoDateDaysAgo(92), end: isoDateDaysAgo(3) },
  ];

  const windows: GscWindowResult[] = [];
  try {
    for (const w of windowsDef) {
      const queries: GscWindowResult["queries"] = [];
      let startRow = 0;
      const rowLimit = 500;
      let totalClicks = 0;
      let totalImpressions = 0;
      let weightedPos = 0;

      while (true) {
        const res = await fetchWithRetry(
          `https://www.googleapis.com/webmasters/v3/sites/${encodedProp}/searchAnalytics/query`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${auth.token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              startDate: w.start,
              endDate: w.end,
              dimensions: ["query", "page"],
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
            timeoutMs: config.apiTimeoutMs,
            retries: config.retryLimit,
          }
        );

        if (!res.ok) {
          return {
            status: "ERROR",
            reason: `GSC query failed with HTTP ${res.status}`,
            windows,
            inspections: [],
          };
        }

        const data = (await res.json()) as {
          rows?: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[];
        };
        const rows = data.rows || [];
        for (const row of rows) {
          const page = row.keys[1] || "";
          if (!isMainDomainUrl(page)) continue;
          totalClicks += row.clicks;
          totalImpressions += row.impressions;
          weightedPos += row.position * row.impressions;
          queries.push({
            query: row.keys[0] || "",
            page,
            clicks: row.clicks,
            impressions: row.impressions,
            ctr: row.ctr,
            position: row.position,
          });
        }

        if (rows.length < rowLimit || startRow >= 2000) break;
        startRow += rowLimit;
      }

      windows.push({
        windowLabel: w.label,
        startDate: w.start,
        endDate: w.end,
        clicks: totalClicks,
        impressions: totalImpressions,
        ctr: totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0,
        position: totalImpressions > 0 ? Number((weightedPos / totalImpressions).toFixed(2)) : 0,
        queries,
      });
    }

    const inspections: GscInspectionResult[] = [];
    for (const url of inspectUrls.filter(isMainDomainUrl).slice(0, 20)) {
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
      if (!res.ok) continue;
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
      if (idx) {
        inspections.push({
          url,
          verdict: idx.verdict || "UNKNOWN",
          coverageState: idx.coverageState || "Unknown",
          googleCanonical: idx.googleCanonical || null,
          userCanonical: idx.userCanonical || null,
          lastCrawlTime: idx.lastCrawlTime || null,
        });
      }
    }

    return { status: "CONFIGURED", windows, inspections };
  } catch (err) {
    return {
      status: "ERROR",
      reason: err instanceof Error ? err.message : String(err),
      windows,
      inspections: [],
    };
  }
}
