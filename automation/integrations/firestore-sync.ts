import type {
  AutopilotConfig,
  DashboardSummarySnapshot,
  IntelligenceDashboardSnapshot,
} from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import { getGoogleAccessToken } from "./google-auth.ts";
import { fetchWithRetry } from "../utils/http.ts";

export const ALLOWED_COMMAND_TYPES = new Set([
  "RUN_FULL_CYCLE",
  "RUN_TECHNICAL_AUDIT",
  "RUN_INDEXING_CHECK",
  "REFRESH_SEARCH_DATA",
  "ANALYZE_KEYWORDS",
  "RUN_AEO_ANALYSIS",
  "RUN_GEO_MONITORING",
  "REFRESH_COMPETITORS",
  "GENERATE_CONTENT_OPPORTUNITIES",
  "GENERATE_REPORTS",
  "PAUSE_AUTOPILOT",
  "RESUME_AUTOPILOT",
  "EMERGENCY_STOP",
]);

export interface QueuedCommand {
  commandId: string;
  commandType: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SyncResult {
  synced: boolean;
  status: "SYNCED" | "SKIPPED_DUPLICATE" | "UNCONFIGURED" | "OFFLINE_QUEUED" | "ERROR";
  runId: string | null;
  reason: string;
}

export function isAuthorizedCommandType(commandType: string): boolean {
  return ALLOWED_COMMAND_TYPES.has(commandType);
}

export function validateCommandRecord(cmd: QueuedCommand, nowMs = Date.now()): {
  valid: boolean;
  reason?: string;
} {
  if (!isAuthorizedCommandType(cmd.commandType)) {
    return { valid: false, reason: `Disallowed command type: ${cmd.commandType}` };
  }
  const expMs = Date.parse(cmd.expiresAt);
  if (Number.isNaN(expMs) || nowMs > expMs) {
    return { valid: false, reason: "Command expired" };
  }
  return { valid: true };
}

export async function syncSnapshotToFirestore(
  db: AutopilotDatabase,
  config: AutopilotConfig,
  summary: DashboardSummarySnapshot,
  intelligence: IntelligenceDashboardSnapshot
): Promise<SyncResult> {
  const prevSync = db.db
    .prepare("SELECT last_synced_run_id FROM sync_state WHERE site_id = ?")
    .get(config.siteId) as { last_synced_run_id: string | null } | undefined;

  if (summary.lastRunId && prevSync?.last_synced_run_id === summary.lastRunId) {
    return {
      synced: false,
      status: "SKIPPED_DUPLICATE",
      runId: summary.lastRunId,
      reason: "Latest run already synchronized.",
    };
  }

  const now = new Date().toISOString();

  if (config.dryRun || !config.googleServiceAccountKeyPath) {
    db.db
      .prepare(
        `INSERT INTO sync_state (site_id, last_synced_run_id, last_synced_at, pending_count, status)
         VALUES (?, ?, ?, 1, 'UNCONFIGURED')
         ON CONFLICT(site_id) DO UPDATE SET pending_count = pending_count + 1, status = 'UNCONFIGURED'`
      )
      .run(config.siteId, prevSync?.last_synced_run_id ?? null, now);
    return {
      synced: false,
      status: "UNCONFIGURED",
      runId: summary.lastRunId,
      reason: config.dryRun
        ? "Skipped Firestore write during dry-run."
        : "Google Service Account key not configured for server-side Firestore sync.",
    };
  }

  try {
    const token = await getGoogleAccessToken(config.googleServiceAccountKeyPath, [
      "https://www.googleapis.com/auth/datastore",
    ]);
    const projectId = process.env.FIREBASE_PROJECT_ID || "tnwebz";
    const docUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/seo_autopilot_sites/${encodeURIComponent(config.siteId)}`;

    const payload = {
      fields: {
        siteId: { stringValue: config.siteId },
        lastRunId: { stringValue: summary.lastRunId ?? "" },
        lastRunStatus: { stringValue: summary.lastRunStatus ?? "" },
        lastSyncedAt: { stringValue: now },
        totalPages: { integerValue: String(summary.totalPages) },
        openCritical: { integerValue: String(summary.openIssuesBySeverity.CRITICAL) },
        openHigh: { integerValue: String(summary.openIssuesBySeverity.HIGH) },
        keywordOpportunities: { integerValue: String(intelligence.keywordOpportunitiesCount) },
        aeoIssues: { integerValue: String(intelligence.aeoIssuesCount) },
      },
    };

    const res = await fetchWithRetry(docUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      timeoutMs: config.apiTimeoutMs,
      retries: 2,
    });

    if (!res.ok) {
      throw new Error(`Firestore REST returned HTTP ${res.status}`);
    }

    db.db
      .prepare(
        `INSERT INTO sync_state (site_id, last_synced_run_id, last_synced_at, pending_count, status)
         VALUES (?, ?, ?, 0, 'SYNCED')
         ON CONFLICT(site_id) DO UPDATE SET last_synced_run_id = excluded.last_synced_run_id, last_synced_at = excluded.last_synced_at, pending_count = 0, status = 'SYNCED'`
      )
      .run(config.siteId, summary.lastRunId, now);

    return {
      synced: true,
      status: "SYNCED",
      runId: summary.lastRunId,
      reason: "Incremental snapshot synced to Firestore.",
    };
  } catch (err) {
    db.db
      .prepare(
        `INSERT INTO sync_state (site_id, last_synced_run_id, last_synced_at, pending_count, status)
         VALUES (?, NULL, ?, 1, 'OFFLINE_QUEUED')
         ON CONFLICT(site_id) DO UPDATE SET pending_count = pending_count + 1, status = 'OFFLINE_QUEUED'`
      )
      .run(config.siteId, now);

    return {
      synced: false,
      status: "OFFLINE_QUEUED",
      runId: summary.lastRunId,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

export function enqueueLocalCommand(
  db: AutopilotDatabase,
  siteId: string,
  commandId: string,
  commandType: string,
  expiresInHours = 24
): { accepted: boolean; reason: string } {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + expiresInHours * 3600 * 1000).toISOString();
  const check = validateCommandRecord(
    { commandId, commandType, issuedAt: now.toISOString(), expiresAt },
    now.getTime()
  );
  if (!check.valid) {
    return { accepted: false, reason: check.reason ?? "Invalid command" };
  }

  const existing = db.db
    .prepare("SELECT command_id FROM command_queue WHERE command_id = ?")
    .get(commandId);
  if (existing) {
    return { accepted: false, reason: "Duplicate commandId ignored" };
  }

  db.db
    .prepare(
      "INSERT INTO command_queue (command_id, site_id, command_type, status, issued_at, expires_at) VALUES (?, ?, ?, 'QUEUED', ?, ?)"
    )
    .run(commandId, siteId, commandType, now.toISOString(), expiresAt);

  return { accepted: true, reason: "Command queued" };
}
