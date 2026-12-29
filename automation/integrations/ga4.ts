import type { AutopilotConfig, IntegrationStatus } from "../types.ts";
import { getGoogleAccessToken } from "./google-auth.ts";
import { fetchWithRetry } from "../utils/http.ts";

export const TRACKED_CONVERSION_EVENTS = [
  "whatsapp_click",
  "phone_click",
  "email_click",
  "contact_form_success",
  "pricing_package_select",
  "project_enquiry_click",
] as const;

export interface Ga4Summary {
  status: IntegrationStatus;
  reason?: string;
  activeUsers: number | null;
  sessions: number | null;
  organicSessions: number | null;
  engagementRate: number | null;
  avgEngagementSec: number | null;
  events: Record<string, number>;
}

export async function runGa4Sync(config: AutopilotConfig): Promise<Ga4Summary> {
  if (!config.ga4PropertyId) {
    return {
      status: "UNCONFIGURED",
      reason: "GA4_PROPERTY_ID not configured",
      activeUsers: null,
      sessions: null,
      organicSessions: null,
      engagementRate: null,
      avgEngagementSec: null,
      events: {},
    };
  }

  const auth = await getGoogleAccessToken(
    config.googleServiceAccountKeyPath,
    ["https://www.googleapis.com/auth/analytics.readonly"],
    config.apiTimeoutMs
  );

  if (!auth.token) {
    return {
      status: "UNCONFIGURED",
      reason: auth.reason,
      activeUsers: null,
      sessions: null,
      organicSessions: null,
      engagementRate: null,
      avgEngagementSec: null,
      events: {},
    };
  }

  const hostFilter = {
    filter: {
      fieldName: "hostName",
      stringFilter: { matchType: "EXACT", value: config.siteId },
    },
  };

  try {
    const res = await fetchWithRetry(
      `https://analyticsdata.googleapis.com/v1beta/properties/${config.ga4PropertyId}:runReport`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dateRanges: [{ startDate: "28daysAgo", endDate: "yesterday" }],
          dimensionFilter: hostFilter,
          metrics: [
            { name: "activeUsers" },
            { name: "sessions" },
            { name: "engagementRate" },
            { name: "userEngagementDuration" },
          ],
        }),
        timeoutMs: config.apiTimeoutMs,
        retries: config.retryLimit,
      }
    );

    if (!res.ok) {
      return {
        status: "ERROR",
        reason: `GA4 Data API HTTP ${res.status}`,
        activeUsers: null,
        sessions: null,
        organicSessions: null,
        engagementRate: null,
        avgEngagementSec: null,
        events: {},
      };
    }

    const report = (await res.json()) as {
      rows?: { metricValues: { value: string }[] }[];
    };
    const vals = report.rows?.[0]?.metricValues || [];
    const activeUsers = Number(vals[0]?.value || 0);
    const sessions = Number(vals[1]?.value || 0);
    const engagementRate = Number(vals[2]?.value || 0);
    const totalDuration = Number(vals[3]?.value || 0);

    // Query conversion events
    const evRes = await fetchWithRetry(
      `https://analyticsdata.googleapis.com/v1beta/properties/${config.ga4PropertyId}:runReport`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dateRanges: [{ startDate: "28daysAgo", endDate: "yesterday" }],
          dimensions: [{ name: "eventName" }],
          metrics: [{ name: "eventCount" }],
          dimensionFilter: {
            andGroup: {
              expressions: [
                hostFilter,
                {
                  filter: {
                    fieldName: "eventName",
                    inListFilter: { values: [...TRACKED_CONVERSION_EVENTS] },
                  },
                },
              ],
            },
          },
        }),
        timeoutMs: config.apiTimeoutMs,
        retries: config.retryLimit,
      }
    );

    const events: Record<string, number> = {};
    if (evRes.ok) {
      const evData = (await evRes.json()) as {
        rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[];
      };
      for (const row of evData.rows || []) {
        const name = row.dimensionValues[0]?.value;
        const count = Number(row.metricValues[0]?.value || 0);
        if (name) events[name] = count;
      }
    }

    return {
      status: "CONFIGURED",
      activeUsers,
      sessions,
      organicSessions: null,
      engagementRate: Number((engagementRate * 100).toFixed(2)),
      avgEngagementSec: sessions > 0 ? Number((totalDuration / sessions).toFixed(1)) : 0,
      events,
    };
  } catch (err) {
    return {
      status: "ERROR",
      reason: err instanceof Error ? err.message : String(err),
      activeUsers: null,
      sessions: null,
      organicSessions: null,
      engagementRate: null,
      avgEngagementSec: null,
      events: {},
    };
  }
}
