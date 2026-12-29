import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { AutopilotConfig } from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import { fetchWithRetry } from "../utils/http.ts";

const ALLOWED_DEPLOY_PATH_RE = /^src\/(app|components|lib)\/.*\.(ts|tsx|css|md)$/;
const FORBIDDEN_DEPLOY_PATH_RE = /(?:\.env|secret|credential|firebase|AdminContext|pricing-config)/i;

export function isDeployFileAllowed(filePath: string): boolean {
  const norm = filePath.replace(/\\/g, "/");
  if (FORBIDDEN_DEPLOY_PATH_RE.test(norm)) return false;
  return ALLOWED_DEPLOY_PATH_RE.test(norm);
}

export interface DeploymentCheckResult {
  allowed: boolean;
  reason: string;
  prevCommit: string | null;
}

export function preflightDeploymentCheck(
  projectRoot: string,
  config: AutopilotConfig,
  changedFiles: string[]
): DeploymentCheckResult {
  if (config.dryRun || !config.autoDeploy || config.mode !== "safe_auto") {
    return {
      allowed: false,
      reason: `Deployment disabled (mode=${config.mode}, autoDeploy=${config.autoDeploy}, dryRun=${config.dryRun})`,
      prevCommit: null,
    };
  }

  for (const f of changedFiles) {
    if (!isDeployFileAllowed(f)) {
      return {
        allowed: false,
        reason: `File "${f}" is outside deployment allowlist or touches protected business/auth files.`,
        prevCommit: null,
      };
    }
  }

  try {
    const dirty = execFileSync("git", ["status", "--porcelain"], {
      cwd: projectRoot,
      encoding: "utf8",
    }).trim();
    if (dirty.length > 0) {
      return {
        allowed: false,
        reason: "Working tree has uncommitted user changes; aborting automated deployment.",
        prevCommit: null,
      };
    }

    const prevCommit = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: projectRoot,
      encoding: "utf8",
    }).trim();

    return { allowed: true, reason: "Preflight passed", prevCommit };
  } catch (err) {
    return {
      allowed: false,
      reason: `Git preflight failed: ${err instanceof Error ? err.message : String(err)}`,
      prevCommit: null,
    };
  }
}

export async function verifyProductionHealth(
  siteUrl: string,
  extraUrls: string[] = []
): Promise<{ healthy: boolean; failures: string[] }> {
  const base = siteUrl.replace(/\/+$/, "");
  const targets = Array.from(
    new Set([
      `${base}/`,
      `${base}/services/website-development`,
      `${base}/pricing`,
      `${base}/contact`,
      `${base}/sitemap.xml`,
      `${base}/robots.txt`,
      ...extraUrls,
    ])
  );

  const failures: string[] = [];
  for (const url of targets) {
    try {
      const res = await fetchWithRetry(url, { timeoutMs: 8000, retries: 1 });
      if (res.status !== 200) {
        failures.push(`${url} returned HTTP ${res.status}`);
        continue;
      }
      if (!url.endsWith(".xml") && !url.endsWith(".txt")) {
        const html = await res.text();
        if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html)) {
          failures.push(`${url} contains unexpected noindex directive`);
        }
        if (/(?:₹|Rs\.?\s*)(?:3,?999|4,?000)\b/.test(html)) {
          failures.push(`${url} contains deprecated pricing`);
        }
      }
    } catch (err) {
      failures.push(`${url} failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { healthy: failures.length === 0, failures };
}

export function recordDeploymentAndEvaluateRollback(
  db: AutopilotDatabase,
  input: {
    deploymentId: string;
    runId: string;
    siteId: string;
    prevCommit: string;
    newCommit: string | null;
    changedFiles: string[];
    healthPassed: boolean;
  }
): { rollbackTriggered: boolean; reason: string } {
  const recentRollbacks = db.db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM deployment_history WHERE site_id = ? AND rollback_triggered = 1 AND created_at >= ?"
    )
    .get(input.siteId, new Date(Date.now() - 24 * 3600 * 1000).toISOString()) as { cnt: number };

  const shouldRollback = !input.healthPassed && (recentRollbacks?.cnt ?? 0) < 2;
  const status = input.healthPassed ? "VERIFIED" : shouldRollback ? "ROLLED_BACK" : "FAILED_ROLLBACK_LIMIT";

  db.db
    .prepare(
      `INSERT INTO deployment_history (deployment_id, run_id, site_id, prev_commit, new_commit, changed_files_json, status, verification_passed, rollback_triggered, rollback_target, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.deploymentId,
      input.runId,
      input.siteId,
      input.prevCommit,
      input.newCommit,
      JSON.stringify(input.changedFiles),
      status,
      input.healthPassed ? 1 : 0,
      shouldRollback ? 1 : 0,
      shouldRollback ? input.prevCommit : null,
      new Date().toISOString()
    );

  if (shouldRollback) {
    return {
      rollbackTriggered: true,
      reason: `Health verification failed; rollback prepared to ${input.prevCommit}.`,
    };
  }
  if (!input.healthPassed) {
    return {
      rollbackTriggered: false,
      reason: "Rollback limit reached (2 in 24h); manual review required.",
    };
  }
  return { rollbackTriggered: false, reason: "Production health verified." };
}

export function ensureLocalBackupDir(backupsDir: string): string {
  fs.mkdirSync(backupsDir, { recursive: true });
  return path.resolve(backupsDir);
}
