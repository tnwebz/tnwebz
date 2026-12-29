import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";

import {
  dpapiProtectText,
  dpapiUnprotectText,
  getGoogleAccessToken,
  hasDesktopOAuthConfigured,
  saveDesktopOAuthClientFile,
  saveDpapiTokens,
  validateDesktopOAuthClientJson,
} from "../integrations/google-auth.ts";

test("1. Desktop OAuth JSON validation & DPAPI round-trip", () => {
  assert.equal(validateDesktopOAuthClientJson("{bad").valid, false);
  assert.equal(
    validateDesktopOAuthClientJson(JSON.stringify({ web: { client_id: "x" } })).valid,
    false
  );
  assert.equal(
    validateDesktopOAuthClientJson(
      JSON.stringify({ installed: { client_id: "cid", client_secret: "csec" } })
    ).valid,
    true
  );

  const plain = JSON.stringify({ access_token: "at_123", refresh_token: "rt_456" });
  const cipher = dpapiProtectText(plain);
  assert.ok(!cipher.includes("at_123"));
  assert.equal(dpapiUnprotectText(cipher), plain);
});

test("2. Unattended Desktop OAuth token refresh via DPAPI storage", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnwebz-oauth-"));
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        access_token: "fresh_access_tok",
        expires_in: 3600,
        scope: "https://www.googleapis.com/auth/webmasters.readonly",
      })
    );
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const addr = server.address() as { port: number };

  try {
    const clientJsonPath = path.join(dir, "raw-client.json");
    fs.writeFileSync(
      clientJsonPath,
      JSON.stringify({
        installed: {
          client_id: "test_cid",
          client_secret: "test_csec",
          token_uri: `http://127.0.0.1:${addr.port}/token`,
        },
      }),
      "utf8"
    );

    saveDesktopOAuthClientFile(clientJsonPath, dir);
    saveDpapiTokens(
      {
        access_token: "expired_tok",
        refresh_token: "saved_refresh_tok",
        expires_at: Date.now() - 10_000,
        scope: "https://www.googleapis.com/auth/webmasters.readonly",
      },
      dir
    );

    assert.equal(hasDesktopOAuthConfigured(dir), true);

    const auth = await getGoogleAccessToken(
      "",
      ["https://www.googleapis.com/auth/webmasters.readonly"],
      5000,
      dir
    );
    assert.equal(auth.token, "fresh_access_tok");
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

test("3. Post-deployment baseline guard & pre-deployment reclassification", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnwebz-baseline-"));
  const { AutopilotDatabase } = await import("../database/client.ts");
  const { isMainDomainUrl, normalizeMainDomainUrl } = await import("../integrations/gsc.ts");
  const db = new AutopilotDatabase(path.join(dir, "autopilot.db"));
  try {
    // Homepage normalization & strict domain isolation
    assert.equal(normalizeMainDomainUrl("https://tnwebz.com"), "https://tnwebz.com/");
    assert.equal(normalizeMainDomainUrl("https://tnwebz.com/"), "https://tnwebz.com/");
    assert.equal(isMainDomainUrl("https://tnwebz.com"), true);
    assert.equal(isMainDomainUrl("https://www.tnwebz.com/"), false);
    assert.equal(isMainDomainUrl("https://client.tnwebz.com/"), false);
    assert.equal(isMainDomainUrl("http://tnwebz.com/"), false);

    db.ensureWebsite("tnwebz.com", "https://tnwebz.com", "TNWebz");
    db.seedHistoricalBaseline("tnwebz.com");
    // Dec 26 date predates Dec 30 deployment -> stored as pre_deployment_28d_baseline
    db.recordPostDeploymentBaseline("tnwebz.com", "2026-11-29", "2026-12-26", 5, 71, 7.04, 10.18);
    db.recordPreDeploymentBaseline("tnwebz.com", "2026-11-29", "2026-12-26", 99, 999, 10, 5); // idempotent

    const baselines = db.db
      .prepare("SELECT window_label, clicks, impressions FROM search_performance WHERE site_id = ? AND is_baseline = 1")
      .all("tnwebz.com") as { window_label: string; clicks: number; impressions: number }[];
    assert.equal(baselines.length, 2);
    assert.ok(baselines.some((b) => b.window_label === "historical_90d_baseline" && b.clicks === 11 && b.impressions === 150));
    assert.ok(baselines.some((b) => b.window_label === "pre_deployment_28d_baseline" && b.clicks === 5 && b.impressions === 71));
  } finally {
    db.close();
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // ignore
    }
  }
});
