import type { AutopilotConfig, IntegrationStatus } from "../types.ts";
import { fetchWithRetry } from "../utils/http.ts";

export interface BingSyncResult {
  status: IntegrationStatus;
  reason?: string;
  queryStatsCount: number;
}

export async function runBingSync(config: AutopilotConfig): Promise<BingSyncResult> {
  if (!config.bingApiKey) {
    return { status: "UNCONFIGURED", reason: "BING_WEBMASTER_API_KEY not configured", queryStatsCount: 0 };
  }

  try {
    const endpoint = `https://ssl.bing.com/webmaster/api.svc/json/GetQueryStats?siteUrl=${encodeURIComponent(
      config.siteUrl
    )}&apikey=${encodeURIComponent(config.bingApiKey)}`;
    const res = await fetchWithRetry(endpoint, {
      timeoutMs: config.apiTimeoutMs,
      retries: config.retryLimit,
    });
    if (!res.ok) {
      return { status: "ERROR", reason: `Bing API HTTP ${res.status}`, queryStatsCount: 0 };
    }
    const data = (await res.json()) as { d?: unknown[] };
    return { status: "CONFIGURED", queryStatsCount: Array.isArray(data.d) ? data.d.length : 0 };
  } catch (err) {
    return {
      status: "ERROR",
      reason: err instanceof Error ? err.message : String(err),
      queryStatsCount: 0,
    };
  }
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
      return parsed.origin === config.siteUrl && !parsed.pathname.startsWith("/api/") && !parsed.pathname.startsWith("/admin");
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
