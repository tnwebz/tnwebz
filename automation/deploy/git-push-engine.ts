import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { AutopilotConfig } from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import { isDeployFileAllowed, verifyProductionHealth } from "./deployment-engine.ts";
import { dispatchDashboardNotification } from "../notifications/notifier.ts";

export const PERMITTED_AUTO_RULES = new Set([
  "BROKEN_INTERNAL_LINK",
  "MISSING_CANONICAL",
  "DUPLICATE_BRAND_SUFFIX",
  "MISSING_META_DESC",
  "FAQ_SCHEMA_MISMATCH",
]);

const DIFF_SECRET_RE = /(?:BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AUTOPILOT_AI_API_KEY\s*=|AUTOPILOT_ADMIN_SECRET\s*=)/;
const FORBIDDEN_COMMIT_PATH_RE = /(?:\.env|\.db$|\.sqlite|\.log$|reports\/autopilot\/|backups\/)/i;

export function scanDiffForSecretsAndForbiddenFiles(
  diffText: string,
  changedFiles: string[]
): { safe: boolean; reason?: string } {
  for (const f of changedFiles) {
    const norm = f.replace(/\\/g, "/");
    if (FORBIDDEN_COMMIT_PATH_RE.test(norm) || !isDeployFileAllowed(norm)) {
      return { safe: false, reason: `Forbidden or non-allowlisted file in staged set: ${norm}` };
    }
  }
  if (DIFF_SECRET_RE.test(diffText)) {
    return { safe: false, reason: "Potential secret or credential pattern detected in staged diff" };
  }
  return { safe: true };
}

export interface GitPushResult {
  pushed: boolean;
  pushId: string;
  status:
    | "PUSHED"
    | "DISABLED"
    | "EMPTY_CHANGES"
    | "LIMIT_EXCEEDED"
    | "VALIDATION_FAILED"
    | "SECRET_BLOCKED"
    | "REMOTE_CONFLICT"
    | "ERROR";
  prevHead: string | null;
  newCommit: string | null;
  changedFiles: string[];
  reason: string;
}

export function executeControlledGitPush(
  projectRoot: string,
  db: AutopilotDatabase,
  config: AutopilotConfig,
  runId: string,
  applyPatchFn: (worktreeDir: string) => { changedFiles: string[]; commitMessage: string },
  validateFn?: (worktreeDir: string) => { ok: boolean; reason?: string }
): GitPushResult {
  const pushId = `push_${Date.now()}`;

  const pausedRow = db.db
    .prepare("SELECT value FROM automation_settings WHERE site_id = ? AND key = 'auto_git_push_paused'")
    .get(config.siteId) as { value: string } | undefined;

  if (!config.autoGitPush || config.dryRun || pausedRow?.value === "true") {
    return {
      pushed: false,
      pushId,
      status: "DISABLED",
      prevHead: null,
      newCommit: null,
      changedFiles: [],
      reason: pausedRow?.value === "true"
        ? "Automatic Git push is paused after a previous verification failure."
        : `Automatic Git push disabled (autoGitPush=${config.autoGitPush}, dryRun=${config.dryRun}).`,
    };
  }

  // Conservative limit: maximum 1 automatic production push per 24 hours
  const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const recentPushRow = db.db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM git_push_history
       WHERE site_id = ? AND status = 'PUSHED' AND created_at >= ?`
    )
    .get(config.siteId, cutoff24h) as { cnt: number } | undefined;

  if ((recentPushRow?.cnt ?? 0) >= 1) {
    return {
      pushed: false,
      pushId,
      status: "LIMIT_EXCEEDED",
      prevHead: null,
      newCommit: null,
      changedFiles: [],
      reason: "24-hour automatic push limit reached (max 1 push per 24 hours).",
    };
  }

  const remote = config.gitRemote || "origin";
  const branch = config.gitBranch || "main";
  const worktreeDir = path.join(projectRoot, `.autopilot-worktree-tmp-${Date.now()}`);

  const git = (args: string[], cwd = projectRoot) =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

  let prevHead: string | null = null;
  try {
    // 1. Fetch latest remote production branch
    git(["fetch", remote, branch]);
    prevHead = git(["rev-parse", `${remote}/${branch}`]);

    // 2. Create isolated worktree from remote HEAD (preserves all developer uncommitted changes in projectRoot)
    git(["worktree", "add", "--detach", worktreeDir, prevHead]);

    // 3. Apply deterministic changes
    const patch = applyPatchFn(worktreeDir);
    const changedFiles = patch.changedFiles.map((f) => f.replace(/\\/g, "/"));

    if (changedFiles.length === 0) {
      return {
        pushed: false,
        pushId,
        status: "EMPTY_CHANGES",
        prevHead,
        newCommit: null,
        changedFiles: [],
        reason: "No files modified; empty commit prevented.",
      };
    }

    if (changedFiles.length > config.maxModifiedPagesPerCycle) {
      return {
        pushed: false,
        pushId,
        status: "LIMIT_EXCEEDED",
        prevHead,
        newCommit: null,
        changedFiles,
        reason: `Modified files (${changedFiles.length}) exceed cycle limit (${config.maxModifiedPagesPerCycle}).`,
      };
    }

    // 4. Stage explicit files ONLY (never git add .)
    for (const f of changedFiles) {
      if (!isDeployFileAllowed(f)) {
        return {
          pushed: false,
          pushId,
          status: "SECRET_BLOCKED",
          prevHead,
          newCommit: null,
          changedFiles,
          reason: `File "${f}" is not on the automatic push allowlist.`,
        };
      }
      git(["add", "--", f], worktreeDir);
    }

    const stagedDiff = git(["diff", "--cached"], worktreeDir);
    const secCheck = scanDiffForSecretsAndForbiddenFiles(stagedDiff, changedFiles);
    if (!secCheck.safe) {
      return {
        pushed: false,
        pushId,
        status: "SECRET_BLOCKED",
        prevHead,
        newCommit: null,
        changedFiles,
        reason: secCheck.reason ?? "Staged diff failed secret/allowlist scan",
      };
    }

    // 5. Run pre-push validation (build + SEO audits)
    if (validateFn) {
      const val = validateFn(worktreeDir);
      if (!val.ok) {
        return {
          pushed: false,
          pushId,
          status: "VALIDATION_FAILED",
          prevHead,
          newCommit: null,
          changedFiles,
          reason: val.reason ?? "Pre-push validation failed",
        };
      }
    }

    // 6. Verify remote HEAD did not advance unexpectedly before pushing
    git(["fetch", remote, branch]);
    const latestRemoteHead = git(["rev-parse", `${remote}/${branch}`]);
    if (latestRemoteHead !== prevHead) {
      return {
        pushed: false,
        pushId,
        status: "REMOTE_CONFLICT",
        prevHead,
        newCommit: null,
        changedFiles,
        reason: `Remote ${remote}/${branch} moved (${prevHead.slice(0, 7)} -> ${latestRemoteHead.slice(0, 7)}); aborting push.`,
      };
    }

    // 7. Commit and push (never --force)
    git(["commit", "-m", patch.commitMessage], worktreeDir);
    const newCommit = git(["rev-parse", "HEAD"], worktreeDir);
    git(["push", remote, `HEAD:refs/heads/${branch}`], worktreeDir);

    const rollbackInstructions = `git revert --no-edit ${newCommit} && git push ${remote} ${branch}`;
    db.db
      .prepare(
        `INSERT INTO git_push_history (push_id, run_id, site_id, branch, prev_head, new_commit, commit_message, changed_files_json, status, verification_status, rollback_instructions, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PUSHED', 'PENDING', ?, ?)`
      )
      .run(
        pushId,
        runId,
        config.siteId,
        branch,
        prevHead,
        newCommit,
        patch.commitMessage,
        JSON.stringify(changedFiles),
        rollbackInstructions,
        new Date().toISOString()
      );

    return {
      pushed: true,
      pushId,
      status: "PUSHED",
      prevHead,
      newCommit,
      changedFiles,
      reason: `Committed ${newCommit.slice(0, 7)} and pushed to ${remote}/${branch}.`,
    };
  } catch (err) {
    return {
      pushed: false,
      pushId,
      status: "ERROR",
      prevHead,
      newCommit: null,
      changedFiles: [],
      reason: err instanceof Error ? err.message : String(err),
    };
  } finally {
    try {
      if (fs.existsSync(worktreeDir)) {
        git(["worktree", "remove", "--force", worktreeDir]);
      }
    } catch {
      try {
        fs.rmSync(worktreeDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
      } catch {
        // ignore cleanup error
      }
    }
  }
}

export async function verifyDeployedProduction(
  db: AutopilotDatabase,
  config: AutopilotConfig,
  runId: string,
  pushId: string,
  changedUrls: string[],
  maxRetries = 2
): Promise<{
  status: "VERIFIED" | "PENDING_DEPLOYMENT" | "CONFIRMED_FAILURE";
  failures: string[];
}> {
  let lastFailures: string[] = [];
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const res = await verifyProductionHealth(config.siteUrl, changedUrls);
    if (res.healthy) {
      db.db
        .prepare("UPDATE git_push_history SET verification_status = 'VERIFIED' WHERE push_id = ?")
        .run(pushId);
      return { status: "VERIFIED", failures: [] };
    }
    lastFailures = res.failures;
  }

  // Distinguish transient/502/503 rollout vs confirmed 404/noindex/deprecated price failure
  const isConfirmedHardFailure = lastFailures.some(
    (f) => f.includes("HTTP 404") || f.includes("noindex") || f.includes("deprecated pricing")
  );
  const status = isConfirmedHardFailure ? "CONFIRMED_FAILURE" : "PENDING_DEPLOYMENT";

  db.db
    .prepare("UPDATE git_push_history SET verification_status = ? WHERE push_id = ?")
    .run(status, pushId);

  if (isConfirmedHardFailure) {
    db.db
      .prepare(
        `INSERT INTO automation_settings (site_id, key, value, updated_at)
         VALUES (?, 'auto_git_push_paused', 'true', ?)
         ON CONFLICT(site_id, key) DO UPDATE SET value = 'true', updated_at = excluded.updated_at`
      )
      .run(config.siteId, new Date().toISOString());

    dispatchDashboardNotification(db, {
      siteId: config.siteId,
      runId,
      alertKey: `PROD_VERIFY_FAIL_${pushId}`,
      severity: "CRITICAL",
      title: "Production verification failed — auto-push paused",
      body: `Failures: ${lastFailures.slice(0, 3).join("; ")}. Review rollback instructions in /admin/seo.`,
      cooldownHours: 1,
    });
  }

  return { status, failures: lastFailures };
}
