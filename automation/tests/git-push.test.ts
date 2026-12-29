import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { execFileSync } from "node:child_process";

import { loadAutopilotConfig } from "../config/env.ts";
import { AutopilotDatabase } from "../database/client.ts";
import {
  executeControlledGitPush,
  scanDiffForSecretsAndForbiddenFiles,
  verifyDeployedProduction,
} from "../deploy/git-push-engine.ts";
import {
  dispatchDashboardNotification,
  recoverMissedWindowsNotifications,
} from "../notifications/notifier.ts";

function git(args: string[], cwd: string) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function setupLocalGitRepos(name: string) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `tnwebz-git-${name}-`));
  const bareDir = path.join(root, "remote.git");
  const workDir = path.join(root, "local");
  const otherDir = path.join(root, "other");

  fs.mkdirSync(bareDir, { recursive: true });
  git(["init", "--bare"], bareDir);
  git(["clone", bareDir, workDir], root);
  git(["config", "user.email", "autopilot@tnwebz.test"], workDir);
  git(["config", "user.name", "TNWebz Test"], workDir);
  git(["checkout", "-b", "main"], workDir);

  fs.mkdirSync(path.join(workDir, "src", "app"), { recursive: true });
  fs.writeFileSync(path.join(workDir, "src", "app", "page.tsx"), "export default function Page() { return null; }\n", "utf8");
  git(["add", "src/app/page.tsx"], workDir);
  git(["commit", "-m", "Initial commit"], workDir);
  git(["push", "-u", "origin", "main"], workDir);

  const cfg = loadAutopilotConfig(
    {
      dbPath: path.join(root, "autopilot.db"),
      reportsDir: path.join(root, "reports"),
      logsDir: path.join(root, "logs"),
      backupsDir: path.join(root, "backups"),
      lockFilePath: path.join(root, "autopilot.lock"),
      autoGitPush: true,
      gitRemote: "origin",
      gitBranch: "main",
      dryRun: false,
      windowsNotifications: false,
    },
    workDir
  );

  return { root, bareDir, workDir, otherDir, cfg };
}

test("1 & 5. Successful automatic commit and push while preserving uncommitted developer changes", () => {
  const { root, bareDir, workDir, cfg } = setupLocalGitRepos("push");
  const db = new AutopilotDatabase(cfg.dbPath);
  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");

    // Uncommitted developer change in main working tree
    fs.writeFileSync(path.join(workDir, "dev-notes.txt"), "WIP developer notes\n", "utf8");

    const res = executeControlledGitPush(
      workDir,
      db,
      cfg,
      "run_push_1",
      (wt) => {
        fs.writeFileSync(
          path.join(wt, "src", "app", "page.tsx"),
          "export default function Page() { return 'updated'; }\n",
          "utf8"
        );
        return {
          changedFiles: ["src/app/page.tsx"],
          commitMessage: "chore(seo): update homepage canonical metadata",
        };
      },
      () => ({ ok: true })
    );

    assert.equal(res.pushed, true, res.reason);
    assert.equal(res.status, "PUSHED");
    assert.ok(res.newCommit);
    // Developer uncommitted file still intact and NOT committed
    assert.equal(fs.readFileSync(path.join(workDir, "dev-notes.txt"), "utf8"), "WIP developer notes\n");
    const remoteHead = git(["rev-parse", "main"], bareDir);
    assert.equal(remoteHead, res.newCommit);
  } finally {
    db.close();
    try {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore
    }
  }
});

test("2, 4 & 6. Failed build cancellation, secret detection & empty change prevention", () => {
  const { root, bareDir, workDir, cfg } = setupLocalGitRepos("gates");
  const db = new AutopilotDatabase(cfg.dbPath);
  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    const beforeHead = git(["rev-parse", "main"], bareDir);

    // Empty change prevention
    const emptyRes = executeControlledGitPush(workDir, db, cfg, "r_empty", () => ({
      changedFiles: [],
      commitMessage: "empty",
    }));
    assert.equal(emptyRes.pushed, false);
    assert.equal(emptyRes.status, "EMPTY_CHANGES");

    // Failed build cancellation
    const failVal = executeControlledGitPush(
      workDir,
      db,
      cfg,
      "r_failbuild",
      (wt) => {
        fs.writeFileSync(path.join(wt, "src", "app", "page.tsx"), "export default function Page() { return 'v2'; }\n", "utf8");
        return { changedFiles: ["src/app/page.tsx"], commitMessage: "should cancel" };
      },
      () => ({ ok: false, reason: "npm run build failed" })
    );
    assert.equal(failVal.pushed, false);
    assert.equal(failVal.status, "VALIDATION_FAILED");
    assert.equal(git(["rev-parse", "main"], bareDir), beforeHead);

    // Secret detection
    const sec = scanDiffForSecretsAndForbiddenFiles(
      "+const k = 'AIzaSyDummyKey123456789012345';",
      ["src/app/page.tsx"]
    );
    assert.equal(sec.safe, false);
    const forbiddenPath = scanDiffForSecretsAndForbiddenFiles("+x=1", [".env.autopilot"]);
    assert.equal(forbiddenPath.safe, false);
  } finally {
    db.close();
    try {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore
    }
  }
});

test("3. Remote branch conflict aborts push cleanly", () => {
  const { root, bareDir, workDir, otherDir, cfg } = setupLocalGitRepos("conflict");
  const db = new AutopilotDatabase(cfg.dbPath);
  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");

    const res = executeControlledGitPush(
      workDir,
      db,
      cfg,
      "r_conflict",
      (wt) => {
        // Simulate another developer pushing to remote while worktree is preparing
        git(["clone", "-b", "main", bareDir, otherDir], root);
        git(["config", "user.email", "dev@tnwebz.test"], otherDir);
        git(["config", "user.name", "Dev"], otherDir);
        fs.writeFileSync(path.join(otherDir, "src", "app", "page.tsx"), "export default function Page() { return 'dev'; }\n", "utf8");
        git(["add", "src/app/page.tsx"], otherDir);
        git(["commit", "-m", "Dev commit"], otherDir);
        git(["push", "origin", "main"], otherDir);

        fs.writeFileSync(path.join(wt, "src", "app", "page.tsx"), "export default function Page() { return 'bot'; }\n", "utf8");
        return { changedFiles: ["src/app/page.tsx"], commitMessage: "bot commit" };
      },
      () => ({ ok: true })
    );

    assert.equal(res.pushed, false);
    assert.equal(res.status, "REMOTE_CONFLICT");
  } finally {
    db.close();
    try {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore
    }
  }
});

test("7 & 8. Failed production verification pauses auto-push & notification recovery", async () => {
  const { root, workDir, cfg } = setupLocalGitRepos("verify");
  const db = new AutopilotDatabase(cfg.dbPath);
  const server = http.createServer((_req, res) => {
    res.writeHead(404);
    res.end("Not Found");
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const addr = server.address() as { port: number };

  try {
    db.ensureWebsite(cfg.siteId, cfg.siteUrl, "TNWebz");
    db.db
      .prepare(
        "INSERT INTO git_push_history (push_id, run_id, site_id, branch, prev_head, new_commit, commit_message, changed_files_json, status, verification_status, rollback_instructions, created_at) VALUES ('p1', 'r1', ?, 'main', 'aaa', 'bbb', 'msg', '[]', 'PUSHED', 'PENDING', 'git revert bbb', ?)"
      )
      .run(cfg.siteId, new Date().toISOString());

    const verify = await verifyDeployedProduction(
      db,
      { ...cfg, siteUrl: `http://127.0.0.1:${addr.port}` },
      "r1",
      "p1",
      [],
      1
    );
    assert.equal(verify.status, "CONFIRMED_FAILURE");

    const paused = db.db
      .prepare("SELECT value FROM automation_settings WHERE site_id = ? AND key = 'auto_git_push_paused'")
      .get(cfg.siteId) as { value: string };
    assert.equal(paused.value, "true");

    // Notification recovery check (dryRun=false, windowsNotifications=false -> 1 missed notification queued)
    dispatchDashboardNotification(
      db,
      {
        siteId: cfg.siteId,
        runId: "r2",
        alertKey: "TEST_RECOVER",
        severity: "HIGH",
        title: "Missed alert",
        body: "Body",
      },
      Date.now(),
      { windowsNotifications: false, dryRun: false }
    );
    const rec = recoverMissedWindowsNotifications(db, {
      siteId: cfg.siteId,
      windowsNotifications: false,
      dryRun: true,
    });
    assert.ok(rec.recoveredCount >= 1);
  } finally {
    server.close();
    db.close();
    try {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore
    }
  }
});
