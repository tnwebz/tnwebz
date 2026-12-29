import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

interface LockPayload {
  pid: number;
  runId: string;
  acquiredAtUtc: string;
  hostname: string;
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function acquireExecutionLock(
  lockFilePath: string,
  runId: string,
  staleAfterMs = 2 * 3600 * 1000
): { acquired: boolean; reason?: string; recoveredStale?: boolean } {
  mkdirSync(dirname(lockFilePath), { recursive: true });
  let recoveredStale = false;

  if (existsSync(lockFilePath)) {
    try {
      const existing = JSON.parse(readFileSync(lockFilePath, "utf-8")) as LockPayload;
      const ageMs = Date.now() - new Date(existing.acquiredAtUtc).getTime();
      const alive = isPidAlive(existing.pid);

      if (alive && ageMs < staleAfterMs) {
        return {
          acquired: false,
          reason: `Active lock held by PID ${existing.pid} (run ${existing.runId})`,
        };
      }
      // Recover stale or dead-PID lock
      unlinkSync(lockFilePath);
      recoveredStale = true;
    } catch {
      try {
        unlinkSync(lockFilePath);
        recoveredStale = true;
      } catch {
        return { acquired: false, reason: "Unreadable lock file could not be cleared." };
      }
    }
  }

  const payload: LockPayload = {
    pid: process.pid,
    runId,
    acquiredAtUtc: new Date().toISOString(),
    hostname: process.env.COMPUTERNAME || "local",
  };
  writeFileSync(lockFilePath, JSON.stringify(payload, null, 2), { flag: "wx" });
  return { acquired: true, recoveredStale };
}

export function releaseExecutionLock(lockFilePath: string, runId?: string): void {
  if (!existsSync(lockFilePath)) return;
  try {
    if (runId) {
      const existing = JSON.parse(readFileSync(lockFilePath, "utf-8")) as LockPayload;
      if (existing.runId !== runId && existing.pid !== process.pid) return;
    }
    unlinkSync(lockFilePath);
  } catch {
    // Ignore cleanup errors
  }
}
