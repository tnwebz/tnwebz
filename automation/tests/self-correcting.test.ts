import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { loadAutopilotConfig } from "../config/env.ts";
import { decodeHtmlEntities } from "../crawlers/site-crawler.ts";
import { AutopilotDatabase } from "../database/client.ts";
import {
  executeControlledGitPush,
  scanDiffForSecretsAndForbiddenFiles,
} from "../deploy/git-push-engine.ts";
import {
  generateRepairProposals,
  isDuplicateRepairAttempt,
  isUnsafeRepairPath,
} from "../repairs/repair-engine.ts";
import { getDashboardSummarySnapshot } from "../reports/report-writer.ts";

function safeRm(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {
    // Windows temp cleanup best-effort
  }
}

describe("Phase 1–8 Self-Correcting Automation & Safety", () => {
  it("derives isolated siteId when overrides.siteUrl is localhost so production inventory is never polluted", () => {
    const localCfg = loadAutopilotConfig({ siteUrl: "http://127.0.0.1:3019" });
    assert.equal(localCfg.siteId, "127.0.0.1");
    assert.equal(localCfg.siteUrl, "http://127.0.0.1:3019");

    const prodCfg = loadAutopilotConfig({ siteUrl: "https://tnwebz.com/" });
    assert.equal(prodCfg.siteId, "tnwebz.com");
    assert.equal(prodCfg.siteUrl, "https://tnwebz.com");
  });

  it("decodes HTML entities accurately to eliminate false FAQ_SCHEMA_MISMATCH warnings", () => {
    assert.equal(
      decodeHtmlEntities("Websites &amp; Apps &#x27;Fast&#x27; &quot;SEO&quot; &nbsp;Ready&#39;s"),
      "Websites & Apps 'Fast' \"SEO\"  Ready's"
    );
  });

  it("blocks unsafe repair paths (pricing, legal, auth, admin, secrets) and prevents duplicate repair loops", () => {
    assert.equal(isUnsafeRepairPath("src/app/pricing/page.tsx").unsafe, true);
    assert.equal(isUnsafeRepairPath("src/app/admin/seo/page.tsx").unsafe, true);
    assert.equal(isUnsafeRepairPath("src/lib/firebase-admin.ts").unsafe, true);
    assert.equal(isUnsafeRepairPath(".env.autopilot").unsafe, true);
    assert.equal(isUnsafeRepairPath("src/app/privacy-policy/page.tsx").unsafe, true);
    assert.equal(isUnsafeRepairPath("src/app/services/website-development/page.tsx").unsafe, false);

    const seen = new Set<string>();
    assert.equal(isDuplicateRepairAttempt(seen, "MISSING_META_DESC", "https://tnwebz.com/about"), false);
    assert.equal(isDuplicateRepairAttempt(seen, "MISSING_META_DESC", "https://tnwebz.com/about"), true);
  });

  it("reconciles dashboard nextDueAt to earliest active scheduled_jobs group and counts unique prod URLs", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tnwebz-snap-"));
    const dbPath = path.join(tmpDir, "autopilot.db");
    const db = new AutopilotDatabase(dbPath);
    try {
      db.ensureWebsite("tnwebz.com", "https://tnwebz.com", "TNWebz");
      const now = new Date().toISOString();
      const soon = "2027-01-01T00:00:00.000Z";
      const later = "2027-01-10T00:00:00.000Z";

      // Insert 1 prod page and 1 stray localhost page
      const ins = db.db.prepare(
        `INSERT INTO page_inventory (site_id, url, path, in_sitemap, priority_group, last_status, first_seen_at, last_seen_at)
         VALUES ('tnwebz.com', ?, ?, 1, 'P1', 200, ?, ?)`
      );
      ins.run("https://tnwebz.com/", "/", now, now);
      ins.run("http://127.0.0.1:3015/", "/", now, now);

      db.db
        .prepare(
          `INSERT INTO scheduled_jobs (site_id, job_name, interval_hours, paused, last_status, next_due_at)
           VALUES ('tnwebz.com', 'technical_monitoring', 24, 0, 'COMPLETED', ?),
                  ('tnwebz.com', 'comprehensive_audit', 168, 0, 'COMPLETED', ?)`
        )
        .run(soon, later);

      const cfg = loadAutopilotConfig({ siteUrl: "https://tnwebz.com", dbPath });
      const snap = getDashboardSummarySnapshot(db, cfg);
      assert.equal(snap.totalPages, 1);
      assert.equal(snap.nextDueAtUtc, soon);
    } finally {
      db.close();
      safeRm(tmpDir);
    }
  });

  it("simulates a complete isolated automatic repair cycle: detect -> patch -> validate -> push -> reject unsafe -> rollback", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "tnwebz-sim-"));
    const bareRemote = path.join(tmpRoot, "remote.git");
    const workRepo = path.join(tmpRoot, "repo");
    const dbPath = path.join(tmpRoot, "sim.db");
    const db = new AutopilotDatabase(dbPath);

    try {
      fs.mkdirSync(bareRemote, { recursive: true });
      fs.mkdirSync(workRepo, { recursive: true });
      execFileSync("git", ["init", "--bare", "--initial-branch=main", bareRemote], { stdio: "ignore" });
      execFileSync("git", ["init", "--initial-branch=main", workRepo], { stdio: "ignore" });
      execFileSync("git", ["config", "user.email", "sim@tnwebz.local"], { cwd: workRepo });
      execFileSync("git", ["config", "user.name", "TNWebz Sim"], { cwd: workRepo });

      fs.mkdirSync(path.join(workRepo, "src", "app", "about"), { recursive: true });
      fs.writeFileSync(
        path.join(workRepo, "src", "app", "about", "page.tsx"),
        "export const metadata = { title: 'About | TNWebz | TNWebz' };\nexport default function Page() { return <main>About</main>; }\n"
      );
      execFileSync("git", ["add", "src/app/about/page.tsx"], { cwd: workRepo });
      execFileSync("git", ["commit", "-m", "init"], { cwd: workRepo });
      execFileSync("git", ["remote", "add", "origin", bareRemote], { cwd: workRepo });
      execFileSync("git", ["push", "-u", "origin", "main"], { cwd: workRepo, stdio: "ignore" });

      db.ensureWebsite("tnwebz.com", "https://tnwebz.com", "TNWebz");
      const cfg = loadAutopilotConfig({
        siteUrl: "https://tnwebz.com",
        dbPath,
        autoGitPush: true,
        autoRepair: true,
        mode: "safe_auto",
        dryRun: false,
        gitRemote: "origin",
        gitBranch: "main",
        maxModifiedPagesPerCycle: 5,
      });

      // 1. Detect issue & generate proposal
      const proposals = generateRepairProposals(
        [
          {
            ruleId: "DUPLICATE_BRAND_SUFFIX",
            severity: "LOW",
            status: "OPEN",
            url: "https://tnwebz.com/about",
            title: "Duplicate brand suffix",
            description: "Title repeats TNWebz",
            evidence: "About | TNWebz | TNWebz",
          },
        ],
        cfg
      );
      assert.equal(proposals.length, 1);
      assert.equal(proposals[0].targetFile, "src/app/about/page.tsx");

      // 2. Reject secret/forbidden diff
      const secretScan = scanDiffForSecretsAndForbiddenFiles(
        "AUTOPILOT_AI_API_KEY=AIzaFakeKeyValue123456789012345",
        ["src/app/about/page.tsx"]
      );
      assert.equal(secretScan.safe, false);

      // 3. Apply valid repair in isolated worktree & push to simulated bare remote
      const pushRes = executeControlledGitPush(
        workRepo,
        db,
        cfg,
        "sim_run_1",
        (wtDir) => {
          const target = path.join(wtDir, "src", "app", "about", "page.tsx");
          const fixed = fs.readFileSync(target, "utf8").replace("About | TNWebz | TNWebz", "About | TNWebz");
          fs.writeFileSync(target, fixed);
          return {
            changedFiles: ["src/app/about/page.tsx"],
            commitMessage: "fix(seo): remove duplicate TNWebz suffix on /about",
          };
        },
        (wtDir) => {
          const content = fs.readFileSync(path.join(wtDir, "src", "app", "about", "page.tsx"), "utf8");
          return { ok: !content.includes("TNWebz | TNWebz") && content.includes("About | TNWebz") };
        }
      );
      assert.equal(pushRes.pushed, true);
      assert.equal(pushRes.status, "PUSHED");
      assert.ok(pushRes.newCommit);

      // 4. Verify 24-hour push rate limit blocks a second push in the same 24h window
      const rateLimitedRes = executeControlledGitPush(
        workRepo,
        db,
        cfg,
        "sim_run_ratelimit",
        (wtDir) => {
          fs.appendFileSync(path.join(wtDir, "src", "app", "about", "page.tsx"), "// second\n");
          return { changedFiles: ["src/app/about/page.tsx"], commitMessage: "second push" };
        },
        () => ({ ok: true })
      );
      assert.equal(rateLimitedRes.pushed, false);
      assert.equal(rateLimitedRes.status, "LIMIT_EXCEEDED");

      // 5. Reject failed validation cleanly (simulates rollback protection using a separate siteId window)
      const failCfg = { ...cfg, siteId: "tnwebz.com-valcheck" };
      const failRes = executeControlledGitPush(
        workRepo,
        db,
        failCfg,
        "sim_run_2",
        (wtDir) => {
          fs.appendFileSync(path.join(wtDir, "src", "app", "about", "page.tsx"), "// bad edit\n");
          return { changedFiles: ["src/app/about/page.tsx"], commitMessage: "bad edit" };
        },
        () => ({ ok: false, reason: "Simulated build/audit failure" })
      );
      assert.equal(failRes.pushed, false);
      assert.equal(failRes.status, "VALIDATION_FAILED");

      // 6. Verify production rollback command cleanly reverts the simulated commit
      execFileSync("git", ["pull", "--ff-only", "origin", "main"], { cwd: workRepo, stdio: "ignore" });
      execFileSync("git", ["revert", "--no-edit", pushRes.newCommit!], { cwd: workRepo, stdio: "ignore" });
      const reverted = fs.readFileSync(path.join(workRepo, "src", "app", "about", "page.tsx"), "utf8");
      assert.ok(reverted.includes("About | TNWebz | TNWebz"));
    } finally {
      db.close();
      safeRm(tmpRoot);
    }
  });
});
