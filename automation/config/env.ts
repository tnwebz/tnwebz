import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { AutopilotConfig, OperatingMode } from "../types.ts";

function parseDotEnvFile(filePath: string): Record<string, string> {
  if (!existsSync(filePath)) return {};
  const out: Record<string, string> = {};
  const raw = readFileSync(filePath, "utf-8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function parseBool(val: string | undefined, fallback: boolean): boolean {
  if (val === undefined || val === "") return fallback;
  return val.toLowerCase() === "true" || val === "1";
}

function parseIntBounded(val: string | undefined, fallback: number, min: number, max: number): number {
  if (!val) return fallback;
  const n = Number.parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function parseMode(val: string | undefined): OperatingMode {
  const lower = (val || "monitor").toLowerCase();
  if (lower === "assisted" || lower === "safe_auto") return lower;
  return "monitor";
}

export function getPrivateAppDataDir(): string {
  const localAppData = process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
  return resolve(localAppData, "TNWebz", "autopilot");
}

export function loadAutopilotConfig(
  overrides: Partial<AutopilotConfig> = {},
  projectRoot = process.cwd()
): AutopilotConfig {
  const envFile = parseDotEnvFile(resolve(projectRoot, ".env.autopilot"));
  const get = (k: string) => process.env[k] ?? envFile[k];

  const appDataDir = getPrivateAppDataDir();
  const dbPath = resolve(get("AUTOPILOT_DB_PATH") || join(appDataDir, "autopilot.db"));
  const siteUrl = (overrides.siteUrl || get("SITE_URL") || "https://tnwebz.com").replace(/\/+$/, "");

  let parsedHost = "tnwebz.com";
  try {
    parsedHost = new URL(siteUrl).hostname;
  } catch {
    throw new Error(`Invalid SITE_URL: ${siteUrl}`);
  }

  return {
    siteId: overrides.siteId || parsedHost,
    siteUrl,
    enabled: parseBool(get("AUTOPILOT_ENABLED"), false),
    intervalHours: parseIntBounded(get("AUTOPILOT_INTERVAL_HOURS"), 72, 1, 720),
    mode: parseMode(get("AUTOPILOT_MODE")),
    timezone: get("AUTOPILOT_TIMEZONE") || "Asia/Kolkata",
    autoRepair: parseBool(get("AUTOPILOT_AUTO_REPAIR"), false),
    autoDeploy: parseBool(get("AUTOPILOT_AUTO_DEPLOY"), false),
    indexnowSubmit: parseBool(get("AUTOPILOT_INDEXNOW_SUBMIT"), false),
    dryRun: overrides.dryRun ?? false,
    crawlConcurrency: parseIntBounded(get("AUTOPILOT_CRAWL_CONCURRENCY"), 3, 1, 8),
    requestDelayMs: parseIntBounded(get("AUTOPILOT_REQUEST_DELAY_MS"), 150, 0, 5000),
    retryLimit: parseIntBounded(get("AUTOPILOT_RETRY_LIMIT"), 3, 0, 6),
    apiTimeoutMs: parseIntBounded(get("AUTOPILOT_API_TIMEOUT_MS"), 10000, 1000, 60000),
    maxDurationMs: parseIntBounded(get("AUTOPILOT_MAX_DURATION_MS"), 600000, 10000, 3600000),
    logRetentionDays: parseIntBounded(get("AUTOPILOT_LOG_RETENTION_DAYS"), 90, 7, 365),
    backupRetentionCount: parseIntBounded(get("AUTOPILOT_BACKUP_RETENTION_COUNT"), 10, 1, 100),
    dbPath,
    reportsDir: resolve(projectRoot, "reports", "autopilot"),
    logsDir: join(appDataDir, "logs"),
    backupsDir: join(appDataDir, "backups"),
    lockFilePath: join(appDataDir, "autopilot.lock.json"),
    googleServiceAccountKeyPath: get("GOOGLE_SERVICE_ACCOUNT_KEY_PATH") || "",
    gscPropertyUrl: get("GSC_PROPERTY_URL") || "sc-domain:tnwebz.com",
    ga4PropertyId: get("GA4_PROPERTY_ID") || "",
    bingApiKey: get("BING_WEBMASTER_API_KEY") || "",
    indexnowKey: get("INDEXNOW_KEY") || "",
    psiApiKey: get("PSI_API_KEY") || "",
    psiSampleIntervalDays: parseIntBounded(get("AUTOPILOT_PSI_INTERVAL_DAYS"), 9, 3, 30),
    aiEnabled: parseBool(get("AUTOPILOT_AI_ENABLED"), false),
    aiProvider: ((get("AUTOPILOT_AI_PROVIDER") || "none").toLowerCase() === "gemini"
      ? "gemini"
      : "none") as AutopilotConfig["aiProvider"],
    aiFreeOnly: parseBool(get("AUTOPILOT_AI_FREE_ONLY"), true),
    aiFreeTierConfirmed: parseBool(get("AUTOPILOT_AI_FREE_TIER_CONFIRMED"), false),
    aiModel: get("AUTOPILOT_AI_MODEL") || "gemini-2.5-flash",
    aiApiKey: get("AUTOPILOT_AI_API_KEY") || "",
    aiEndpoint: get("AUTOPILOT_AI_ENDPOINT") || "",
    aiMaxInputTokens: parseIntBounded(get("AUTOPILOT_AI_MAX_INPUT_TOKENS"), 3000, 100, 15000),
    aiMaxInputTokensPerCycle: parseIntBounded(get("AUTOPILOT_AI_MAX_INPUT_TOKENS_PER_CYCLE"), 15000, 500, 15000),
    aiMaxOutputTokens: parseIntBounded(get("AUTOPILOT_AI_MAX_OUTPUT_TOKENS"), 1500, 100, 1500),
    aiMaxRequestsPerCycle: parseIntBounded(get("AUTOPILOT_AI_MAX_REQUESTS_PER_CYCLE"), 10, 0, 10),
    aiMaxRequestsPerDay: parseIntBounded(get("AUTOPILOT_AI_MAX_REQUESTS_PER_DAY"), 10, 0, 10),
    aiMaxRequestsPerMonth: parseIntBounded(get("AUTOPILOT_AI_MAX_REQUESTS_PER_MONTH"), 100, 0, 100),
    aiDailySpendLimitUsd: 0,
    aiMonthlySpendLimitUsd: 0,
    editorialCooldownDays: parseIntBounded(get("AUTOPILOT_EDITORIAL_COOLDOWN_DAYS"), 28, 7, 90),
    maxInternalLinksPerPage: parseIntBounded(get("AUTOPILOT_MAX_LINKS_PER_PAGE"), 2, 1, 5),
    maxModifiedPagesPerCycle: parseIntBounded(get("AUTOPILOT_MAX_MODIFIED_PAGES_PER_CYCLE"), 5, 1, 20),
    competitorIntervalDays: parseIntBounded(get("AUTOPILOT_COMPETITOR_INTERVAL_DAYS"), 14, 7, 30),
    blogIntervalDays: parseIntBounded(get("AUTOPILOT_BLOG_INTERVAL_DAYS"), 7, 3, 30),
    freshnessIntervalDays: parseIntBounded(get("AUTOPILOT_FRESHNESS_INTERVAL_DAYS"), 28, 14, 60),
    autoGitPush: parseBool(get("AUTOPILOT_AUTO_GIT_PUSH"), false),
    gitRemote: get("AUTOPILOT_GIT_REMOTE") || "origin",
    gitBranch: get("AUTOPILOT_GIT_BRANCH") || "main",
    windowsNotifications: parseBool(get("AUTOPILOT_WINDOWS_NOTIFICATIONS"), false),
    ...overrides,
    siteId: overrides.siteId || parsedHost,
    siteUrl,
  };
}
