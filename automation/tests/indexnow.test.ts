import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { AutopilotDatabase } from "../database/client.ts";
import { filterEligibleIndexNowUrls, submitIndexNowBatch } from "../integrations/bing.ts";
import { loadAutopilotConfig } from "../config/env.ts";

test("1. IndexNow excludes subdomains, admin/api routes, and duplicate/unchanged URLs", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnwebz-indexnow-"));
  const db = new AutopilotDatabase(path.join(dir, "autopilot.db"));
  try {
    db.ensureWebsite("tnwebz.com", "https://tnwebz.com", "TNWebz");
    // Record a previous live submission for /pricing with fp1
    db.db
      .prepare(
        "INSERT INTO indexnow_submissions (run_id, site_id, url, content_fingerprint, dry_run, http_status, status, submitted_at) VALUES ('r1', 'tnwebz.com', 'https://tnwebz.com/pricing', 'fp1', 0, 200, 'SUBMITTED', ?)"
      )
      .run(new Date().toISOString());

    const res = filterEligibleIndexNowUrls(db, "tnwebz.com", [
      { url: "https://tnwebz.com/pricing", contentFingerprint: "fp1" }, // unchanged -> skip
      { url: "https://tnwebz.com/about", contentFingerprint: "fp2" }, // new -> include
      { url: "https://tnwebz.com/about", contentFingerprint: "fp2" }, // duplicate in batch -> skip
      { url: "https://client.tnwebz.com/", contentFingerprint: "fp3" }, // subdomain -> ineligible
      { url: "https://tnwebz.com/admin/seo", contentFingerprint: "fp4" }, // admin -> ineligible
      { url: "https://tnwebz.com/api/admin/seo", contentFingerprint: "fp5" }, // api -> ineligible
    ]);

    assert.equal(res.eligible.length, 1);
    assert.equal(res.eligible[0].url, "https://tnwebz.com/about");
    assert.equal(res.skippedDuplicate, 2);
    assert.equal(res.skippedIneligible, 3);

    // Dry-run never hits network
    const cfg = loadAutopilotConfig(
      { dryRun: true, indexnowSubmit: false, indexnowKey: "testkey123456" },
      dir
    );
    const dryRes = await submitIndexNowBatch(cfg, ["https://tnwebz.com/about"]);
    assert.equal(dryRes.dryRun, true);
    assert.equal(dryRes.httpStatus, null);
    assert.equal(dryRes.status, "DRY_RUN_SKIPPED");
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});
