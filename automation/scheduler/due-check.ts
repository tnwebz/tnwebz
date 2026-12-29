import type {
  AutopilotConfig,
  ScheduledTaskGroupState,
  TaskGroupName,
} from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import { addHoursIso, formatIst } from "../utils/time.ts";

export interface ScheduleGroupDefinition {
  groupName: TaskGroupName;
  label: string;
  intervalHours: number;
  frequencyLabel: string;
}

export const HYBRID_SCHEDULE_GROUPS: ScheduleGroupDefinition[] = [
  {
    groupName: "technical_monitoring",
    label: "Technical Monitoring",
    intervalHours: 24,
    frequencyLabel: "Every 24 hours",
  },
  {
    groupName: "search_intelligence",
    label: "Search Intelligence",
    intervalHours: 48,
    frequencyLabel: "Every 48 hours",
  },
  {
    groupName: "hybrid_ai_optimization",
    label: "Hybrid AI Optimization",
    intervalHours: 72,
    frequencyLabel: "Every 72 hours",
  },
  {
    groupName: "comprehensive_audit",
    label: "Comprehensive Audit",
    intervalHours: 168,
    frequencyLabel: "Every 7 days",
  },
  {
    groupName: "competitive_intelligence",
    label: "Competitive Intelligence",
    intervalHours: 336,
    frequencyLabel: "Every 14 days",
  },
  {
    groupName: "strategic_evaluation",
    label: "Strategic Evaluation",
    intervalHours: 672,
    frequencyLabel: "Every 28 days",
  },
];

export interface DueCheckResult {
  due: boolean;
  reason: string;
  enabled: boolean;
  paused: boolean;
  lastSuccessfulRunAtUtc: string | null;
  nextDueAtUtc: string | null;
  nextDueAtIst: string | null;
}

export interface HybridScheduleEvaluation {
  enabled: boolean;
  paused: boolean;
  anyDue: boolean;
  dueGroups: TaskGroupName[];
  groups: ScheduledTaskGroupState[];
  reason: string;
}

export function ensureScheduledGroups(db: AutopilotDatabase, siteId: string): void {
  const stmt = db.db.prepare(`
    INSERT OR IGNORE INTO scheduled_jobs (site_id, job_name, interval_hours, paused, last_status)
    VALUES (?, ?, ?, 0, 'PENDING')
  `);
  for (const g of HYBRID_SCHEDULE_GROUPS) {
    stmt.run(siteId, g.groupName, g.intervalHours);
  }
}

export function setGroupPaused(
  db: AutopilotDatabase,
  siteId: string,
  groupName: TaskGroupName,
  paused: boolean
): void {
  ensureScheduledGroups(db, siteId);
  db.db
    .prepare("UPDATE scheduled_jobs SET paused = ? WHERE site_id = ? AND job_name = ?")
    .run(paused ? 1 : 0, siteId, groupName);
}

export function recordGroupAttempt(
  db: AutopilotDatabase,
  siteId: string,
  groupName: TaskGroupName,
  nowMs = Date.now()
): void {
  ensureScheduledGroups(db, siteId);
  db.db
    .prepare(
      "UPDATE scheduled_jobs SET last_attempt_at = ?, last_status = 'RUNNING' WHERE site_id = ? AND job_name = ?"
    )
    .run(new Date(nowMs).toISOString(), siteId, groupName);
}

export function recordGroupSuccess(
  db: AutopilotDatabase,
  siteId: string,
  groupName: TaskGroupName,
  durationMs: number,
  nowMs = Date.now()
): void {
  ensureScheduledGroups(db, siteId);
  const def = HYBRID_SCHEDULE_GROUPS.find((g) => g.groupName === groupName);
  const intervalHours = def?.intervalHours ?? 72;
  const nowIso = new Date(nowMs).toISOString();
  const nextDueIso = addHoursIso(nowIso, intervalHours);

  db.db
    .prepare(`
      UPDATE scheduled_jobs
      SET last_success_at = ?,
          next_due_at = ?,
          failure_count = 0,
          missed_count = 0,
          last_status = 'COMPLETED',
          last_duration_ms = ?,
          last_error = NULL,
          retry_after_at = NULL
      WHERE site_id = ? AND job_name = ?
    `)
    .run(nowIso, nextDueIso, durationMs, siteId, groupName);
}

export function recordGroupFailure(
  db: AutopilotDatabase,
  siteId: string,
  groupName: TaskGroupName,
  errorMessage: string,
  durationMs: number,
  nowMs = Date.now()
): void {
  ensureScheduledGroups(db, siteId);
  const row = db.db
    .prepare("SELECT failure_count FROM scheduled_jobs WHERE site_id = ? AND job_name = ?")
    .get(siteId, groupName) as { failure_count: number } | undefined;

  const nextFailures = (row?.failure_count ?? 0) + 1;
  // Bounded exponential backoff: 30m, 1h, 2h, 4h ... max 24h
  const backoffMinutes = Math.min(24 * 60, 30 * Math.pow(2, nextFailures - 1));
  const retryAfterIso = new Date(nowMs + backoffMinutes * 60 * 1000).toISOString();

  db.db
    .prepare(`
      UPDATE scheduled_jobs
      SET failure_count = ?,
          last_status = 'FAILED',
          last_duration_ms = ?,
          last_error = ?,
          retry_after_at = ?
      WHERE site_id = ? AND job_name = ?
    `)
    .run(nextFailures, durationMs, errorMessage.slice(0, 500), retryAfterIso, siteId, groupName);
}

export function evaluateHybridSchedule(
  db: AutopilotDatabase,
  config: AutopilotConfig,
  nowMs = Date.now()
): HybridScheduleEvaluation {
  ensureScheduledGroups(db, config.siteId);

  const settingsRows = db.db
    .prepare("SELECT key, value FROM automation_settings WHERE site_id = ?")
    .all(config.siteId) as { key: string; value: string }[];
  const settingsMap = new Map(settingsRows.map((r) => [r.key, r.value]));

  const enabled = settingsMap.has("enabled")
    ? settingsMap.get("enabled") === "true"
    : config.enabled;
  const globalPaused = settingsMap.has("paused")
    ? settingsMap.get("paused") === "true"
    : false;

  const interrupted = db.db
    .prepare("SELECT run_id FROM execution_runs WHERE site_id = ? AND status = 'running' LIMIT 1")
    .get(config.siteId) as { run_id: string } | undefined;

  const legacyLastSuccess = db.db
    .prepare(
      "SELECT finished_at FROM execution_runs WHERE site_id = ? AND status = 'completed' AND dry_run = 0 ORDER BY finished_at DESC LIMIT 1"
    )
    .get(config.siteId) as { finished_at: string } | undefined;

  const jobRows = db.db
    .prepare(
      `SELECT job_name, interval_hours, last_success_at, next_due_at, paused, last_attempt_at,
              failure_count, last_status, last_duration_ms, last_error, retry_after_at
       FROM scheduled_jobs WHERE site_id = ?`
    )
    .all(config.siteId) as {
    job_name: TaskGroupName;
    interval_hours: number;
    last_success_at: string | null;
    next_due_at: string | null;
    paused: number;
    last_attempt_at: string | null;
    failure_count: number;
    last_status: string;
    last_duration_ms: number | null;
    last_error: string | null;
    retry_after_at: string | null;
  }[];

  const rowMap = new Map(jobRows.map((r) => [r.job_name, r]));
  const groups: ScheduledTaskGroupState[] = [];
  const dueGroups: TaskGroupName[] = [];

  for (const def of HYBRID_SCHEDULE_GROUPS) {
    const row = rowMap.get(def.groupName);
    const intervalHours = row?.interval_hours ?? def.intervalHours;
    const intervalMs = intervalHours * 3600 * 1000;
    const groupPaused = (row?.paused ?? 0) === 1;
    const lastSuccessUtc = row?.last_success_at ?? legacyLastSuccess?.finished_at ?? null;
    const nextDueUtc =
      row?.next_due_at ??
      (lastSuccessUtc ? addHoursIso(lastSuccessUtc, intervalHours) : new Date(nowMs).toISOString());
    const nextDueMs = Date.parse(nextDueUtc);

    let due = false;
    let missedIntervals = 0;
    let reason = "Scheduled";

    if (!enabled) {
      reason = "Autopilot disabled";
    } else if (globalPaused || groupPaused) {
      reason = groupPaused ? "Task group paused" : "Autopilot paused";
    } else if (row?.retry_after_at && nowMs < Date.parse(row.retry_after_at)) {
      reason = `Retry backoff until ${row.retry_after_at}`;
    } else if (interrupted && def.groupName === "technical_monitoring") {
      due = true;
      missedIntervals = 1;
      reason = `Recovery required for interrupted run ${interrupted.run_id}`;
    } else if (!lastSuccessUtc) {
      due = true;
      missedIntervals = 1;
      reason = "No previous completed execution recorded";
    } else if (nowMs >= nextDueMs) {
      due = true;
      missedIntervals = Math.max(1, Math.floor((nowMs - nextDueMs) / intervalMs) + 1);
      reason =
        missedIntervals > 1
          ? `Coalesced ${missedIntervals} missed intervals since ${lastSuccessUtc}`
          : `Interval ${intervalHours}h elapsed since ${lastSuccessUtc}`;
    } else {
      reason = `Next due at ${nextDueUtc}`;
    }

    if (due) dueGroups.push(def.groupName);

    groups.push({
      groupName: def.groupName,
      label: def.label,
      intervalHours,
      frequencyLabel: def.frequencyLabel,
      paused: groupPaused,
      due,
      missedIntervals,
      lastAttemptAtUtc: row?.last_attempt_at ?? null,
      lastSuccessAtUtc: lastSuccessUtc,
      lastSuccessAtIst: lastSuccessUtc ? formatIst(new Date(lastSuccessUtc)) : null,
      nextDueAtUtc: nextDueUtc,
      nextDueAtIst: formatIst(new Date(nextDueUtc)),
      lastStatus: row?.last_status ?? "PENDING",
      lastDurationMs: row?.last_duration_ms ?? null,
      failureCount: row?.failure_count ?? 0,
      lastError: row?.last_error ?? null,
      retryAfterAtUtc: row?.retry_after_at ?? null,
      reason,
    });
  }

  return {
    enabled,
    paused: globalPaused,
    anyDue: dueGroups.length > 0,
    dueGroups,
    groups,
    reason: !enabled
      ? "Autopilot is disabled (AUTOPILOT_ENABLED=false)"
      : globalPaused
        ? "Autopilot is paused"
        : dueGroups.length > 0
          ? `Due task groups: ${dueGroups.join(", ")}`
          : "No task groups currently due",
  };
}

export function evaluateDueState(
  db: AutopilotDatabase,
  config: AutopilotConfig,
  nowMs = Date.now()
): DueCheckResult {
  const hybrid = evaluateHybridSchedule(db, config, nowMs);

  const lastSuccess = db.db
    .prepare(
      "SELECT finished_at FROM execution_runs WHERE site_id = ? AND status = 'completed' AND dry_run = 0 ORDER BY finished_at DESC LIMIT 1"
    )
    .get(config.siteId) as { finished_at: string } | undefined;

  const interrupted = db.db
    .prepare("SELECT run_id FROM execution_runs WHERE site_id = ? AND status = 'running' LIMIT 1")
    .get(config.siteId) as { run_id: string } | undefined;

  const legacyLastSuccess = db.db
    .prepare(
      "SELECT finished_at FROM execution_runs WHERE site_id = ? AND status = 'completed' AND dry_run = 0 ORDER BY finished_at DESC LIMIT 1"
    )
    .get(config.siteId) as { finished_at: string } | undefined;

  if (!hybrid.enabled || hybrid.paused) {
    return {
      due: false,
      reason: hybrid.reason,
      enabled: hybrid.enabled,
      paused: hybrid.paused,
      lastSuccessfulRunAtUtc: lastSuccess?.finished_at ?? null,
      nextDueAtUtc: null,
      nextDueAtIst: null,
    };
  }

  if (interrupted) {
    return {
      due: true,
      reason: `Recovery required for interrupted run ${interrupted.run_id}`,
      enabled: hybrid.enabled,
      paused: hybrid.paused,
      lastSuccessfulRunAtUtc: lastSuccess?.finished_at ?? null,
      nextDueAtUtc: new Date(nowMs).toISOString(),
      nextDueAtIst: formatIst(new Date(nowMs)),
    };
  }

  const nextDueCandidates = hybrid.groups
    .filter((g) => !g.paused && g.nextDueAtUtc)
    .map((g) => g.nextDueAtUtc as string)
    .sort();
  const earliestNextDue = nextDueCandidates[0] ?? null;

  return {
    due: hybrid.anyDue,
    reason: hybrid.reason,
    enabled: hybrid.enabled,
    paused: hybrid.paused,
    lastSuccessfulRunAtUtc: lastSuccess?.finished_at ?? null,
    nextDueAtUtc: earliestNextDue,
    nextDueAtIst: earliestNextDue ? formatIst(new Date(earliestNextDue)) : null,
  };
}
