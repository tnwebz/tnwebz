import { createHash, createSign, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { fetchWithRetry } from "../utils/http.ts";
import { getPrivateAppDataDir } from "../config/env.ts";

export const GSC_READONLY_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export interface DesktopOAuthClientFile {
  installed?: {
    client_id: string;
    client_secret: string;
    auth_uri?: string;
    token_uri?: string;
    redirect_uris?: string[];
  };
}

export interface StoredOAuthTokens {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope: string;
  token_type?: string;
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export function getGoogleCredentialsDir(baseDir = getPrivateAppDataDir()): string {
  return join(baseDir, "credentials");
}

export function getDesktopClientPath(baseDir = getPrivateAppDataDir()): string {
  return join(getGoogleCredentialsDir(baseDir), "google-oauth-client.json");
}

export function getDesktopTokensPath(baseDir = getPrivateAppDataDir()): string {
  return join(getGoogleCredentialsDir(baseDir), "google-oauth-tokens.dpapi");
}

export function hasDesktopOAuthConfigured(baseDir = getPrivateAppDataDir()): boolean {
  return existsSync(getDesktopClientPath(baseDir)) && existsSync(getDesktopTokensPath(baseDir));
}

export function dpapiProtectText(plainText: string): string {
  const b64In = Buffer.from(plainText, "utf8").toString("base64");
  const ps = [
    "Add-Type -AssemblyName System.Security",
    `$raw = [Convert]::FromBase64String('${b64In}')`,
    "$enc = [System.Security.Cryptography.ProtectedData]::Protect($raw, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)",
    "[Convert]::ToBase64String($enc)",
  ].join("; ");
  return execFileSync("powershell", ["-NoProfile", "-Command", ps], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

export function dpapiUnprotectText(cipherTextB64: string): string {
  const ps = [
    "Add-Type -AssemblyName System.Security",
    `$enc = [Convert]::FromBase64String('${cipherTextB64.trim()}')`,
    "$raw = [System.Security.Cryptography.ProtectedData]::Unprotect($enc, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)",
    "[System.Text.Encoding]::UTF8.GetString($raw)",
  ].join("; ");
  return execFileSync("powershell", ["-NoProfile", "-Command", ps], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

export function validateDesktopOAuthClientJson(rawJson: string): {
  valid: boolean;
  client?: NonNullable<DesktopOAuthClientFile["installed"]>;
  reason?: string;
} {
  let parsed: DesktopOAuthClientFile;
  try {
    parsed = JSON.parse(rawJson) as DesktopOAuthClientFile;
  } catch {
    return { valid: false, reason: "Selected file is not valid JSON." };
  }
  const inst = parsed.installed;
  if (!inst || !inst.client_id || !inst.client_secret) {
    return {
      valid: false,
      reason: "JSON must be a Google OAuth Desktop client ('installed.client_id' and 'installed.client_secret' required).",
    };
  }
  return { valid: true, client: inst };
}

export function selectDesktopOAuthJsonViaDialog(): string {
  const ps = `
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Title = 'Select Google OAuth Desktop Client JSON'
$downloads = Join-Path $env:USERPROFILE 'Downloads'
if (Test-Path $downloads) { $dlg.InitialDirectory = $downloads }
$dlg.Filter = 'JSON Files (*.json)|*.json'
$dlg.Multiselect = $false
$form = New-Object System.Windows.Forms.Form
$form.TopMost = $true
$res = $dlg.ShowDialog($form)
$form.Dispose()
if ($res -eq [System.Windows.Forms.DialogResult]::OK) {
  Write-Output $dlg.FileName
}
`;
  const selected = execFileSync("powershell", ["-NoProfile", "-Command", ps], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

  if (!selected) {
    throw new Error("File selection cancelled.");
  }
  return selected;
}

export function saveDesktopOAuthClientFile(
  sourcePath: string,
  baseDir = getPrivateAppDataDir()
): NonNullable<DesktopOAuthClientFile["installed"]> {
  if (!existsSync(sourcePath)) {
    throw new Error(`OAuth JSON file not found: ${sourcePath}`);
  }
  const raw = readFileSync(sourcePath, "utf8");
  const check = validateDesktopOAuthClientJson(raw);
  if (!check.valid || !check.client) {
    throw new Error(check.reason ?? "Invalid Desktop OAuth JSON");
  }

  const credDir = getGoogleCredentialsDir(baseDir);
  mkdirSync(credDir, { recursive: true });
  writeFileSync(
    getDesktopClientPath(baseDir),
    JSON.stringify({ installed: check.client }, null, 2),
    "utf8"
  );
  return check.client;
}

export function saveDpapiTokens(
  tokens: StoredOAuthTokens,
  baseDir = getPrivateAppDataDir()
): void {
  const credDir = getGoogleCredentialsDir(baseDir);
  mkdirSync(credDir, { recursive: true });
  const encrypted = dpapiProtectText(JSON.stringify(tokens));
  writeFileSync(getDesktopTokensPath(baseDir), encrypted, "utf8");
}

export function loadDpapiTokens(baseDir = getPrivateAppDataDir()): StoredOAuthTokens | null {
  const tokPath = getDesktopTokensPath(baseDir);
  if (!existsSync(tokPath)) return null;
  try {
    const cipher = readFileSync(tokPath, "utf8").trim();
    const plain = dpapiUnprotectText(cipher);
    return JSON.parse(plain) as StoredOAuthTokens;
  } catch {
    return null;
  }
}

export async function runDesktopOAuthLogin(options: {
  sourceJsonPath?: string;
  baseDir?: string;
  timeoutMs?: number;
} = {}): Promise<{ ok: boolean; scope: string; credentialsDir: string }> {
  const baseDir = options.baseDir ?? getPrivateAppDataDir();
  const clientPath = getDesktopClientPath(baseDir);

  let client: NonNullable<DesktopOAuthClientFile["installed"]>;
  if (options.sourceJsonPath) {
    client = saveDesktopOAuthClientFile(options.sourceJsonPath, baseDir);
  } else if (existsSync(clientPath)) {
    const check = validateDesktopOAuthClientJson(readFileSync(clientPath, "utf8"));
    if (!check.valid || !check.client) {
      const picked = selectDesktopOAuthJsonViaDialog();
      client = saveDesktopOAuthClientFile(picked, baseDir);
    } else {
      client = check.client;
    }
  } else {
    const picked = selectDesktopOAuthJsonViaDialog();
    client = saveDesktopOAuthClientFile(picked, baseDir);
  }

  const state = randomBytes(16).toString("hex");
  const codeVerifier = base64Url(randomBytes(32));
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());

  let server: http.Server;
  const authCodePromise = new Promise<{ code: string; redirectUri: string }>((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        server.close();
      } catch {
        // ignore
      }
      reject(new Error("OAuth login timed out waiting for Google callback."));
    }, options.timeoutMs ?? 180000);

    server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      if (reqUrl.pathname !== "/oauth2callback") {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }

      const errParam = reqUrl.searchParams.get("error");
      const retState = reqUrl.searchParams.get("state");
      const code = reqUrl.searchParams.get("code");

      if (errParam || !code || retState !== state) {
        res.writeHead(400, { "Content-Type": "text/html" });
        res.end("<h2>Authorization failed or state mismatch. You may close this tab.</h2>");
        clearTimeout(timer);
        server.close();
        reject(new Error(errParam ? `Google OAuth error: ${errParam}` : "Invalid OAuth state or missing code"));
        return;
      }

      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<h2>TNWebz SEO Autopilot authorized successfully. You may close this tab.</h2>");
      clearTimeout(timer);
      const addr = server.address() as { port: number };
      server.close();
      resolve({ code, redirectUri: `http://127.0.0.1:${addr.port}/oauth2callback` });
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as { port: number };
      const redirectUri = `http://127.0.0.1:${addr.port}/oauth2callback`;
      const authBase = client.auth_uri || "https://accounts.google.com/o/oauth2/v2/auth";
      const params = new URLSearchParams({
        client_id: client.client_id,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: GSC_READONLY_SCOPE,
        access_type: "offline",
        prompt: "consent",
        state,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
      });
      const authUrl = `${authBase}?${params.toString()}`;
      execFileSync("powershell", ["-NoProfile", "-Command", `Start-Process '${authUrl}'`], {
        stdio: "ignore",
      });
    });
  });

  const { code, redirectUri } = await authCodePromise;
  const tokenUri = client.token_uri || "https://oauth2.googleapis.com/token";
  const tokenRes = await fetchWithRetry(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: client.client_id,
      client_secret: client.client_secret,
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    timeoutMs: 15000,
    retries: 1,
  });

  if (!tokenRes.ok) {
    throw new Error(`Token exchange failed with HTTP ${tokenRes.status}`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    token_type?: string;
  };

  if (!tokenData.access_token) {
    throw new Error("OAuth token response missing access_token");
  }

  saveDpapiTokens(
    {
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
      scope: tokenData.scope || GSC_READONLY_SCOPE,
      token_type: tokenData.token_type || "Bearer",
    },
    baseDir
  );

  return {
    ok: true,
    scope: tokenData.scope || GSC_READONLY_SCOPE,
    credentialsDir: getGoogleCredentialsDir(baseDir),
  };
}

export async function refreshDesktopOAuthToken(
  baseDir = getPrivateAppDataDir(),
  timeoutMs = 10000
): Promise<{ token: string | null; reason?: string }> {
  const clientPath = getDesktopClientPath(baseDir);
  if (!existsSync(clientPath)) {
    return { token: null, reason: "Desktop OAuth client not configured" };
  }
  const tokens = loadDpapiTokens(baseDir);
  if (!tokens) {
    return { token: null, reason: "Desktop OAuth tokens not found or could not be decrypted" };
  }

  if (tokens.access_token && tokens.expires_at > Date.now() + 60_000) {
    return { token: tokens.access_token };
  }

  if (!tokens.refresh_token) {
    return { token: null, reason: "Access token expired and no refresh_token is stored" };
  }

  const check = validateDesktopOAuthClientJson(readFileSync(clientPath, "utf8"));
  if (!check.valid || !check.client) {
    return { token: null, reason: check.reason };
  }

  const tokenUri = check.client.token_uri || "https://oauth2.googleapis.com/token";
  const res = await fetchWithRetry(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: check.client.client_id,
      client_secret: check.client.client_secret,
      refresh_token: tokens.refresh_token,
      grant_type: "refresh_token",
    }),
    timeoutMs,
    retries: 2,
  });

  if (!res.ok) {
    return { token: null, reason: `Desktop OAuth token refresh failed with HTTP ${res.status}` };
  }

  const refreshed = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!refreshed.access_token) {
    return { token: null, reason: "Refresh response missing access_token" };
  }

  saveDpapiTokens(
    {
      access_token: refreshed.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: Date.now() + (refreshed.expires_in ?? 3600) * 1000,
      scope: refreshed.scope || tokens.scope,
      token_type: tokens.token_type || "Bearer",
    },
    baseDir
  );

  return { token: refreshed.access_token };
}

export async function getGoogleAccessToken(
  keyPath: string,
  scopes: string[],
  timeoutMs = 10000,
  baseDir = getPrivateAppDataDir()
): Promise<{ token: string | null; reason?: string }> {
  // 1. Prefer Service Account if explicitly configured
  if (keyPath && existsSync(keyPath)) {
    let key: ServiceAccountKey;
    try {
      key = JSON.parse(readFileSync(keyPath, "utf-8")) as ServiceAccountKey;
    } catch {
      return { token: null, reason: "Invalid service account JSON file" };
    }

    if (!key.client_email || !key.private_key) {
      return { token: null, reason: "Service account JSON missing client_email or private_key" };
    }

    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claimSet = base64Url(
      JSON.stringify({
        iss: key.client_email,
        scope: scopes.join(" "),
        aud: key.token_uri || "https://oauth2.googleapis.com/token",
        exp: now + 3600,
        iat: now,
      })
    );

    const sign = createSign("RSA-SHA256");
    sign.update(`${header}.${claimSet}`);
    const signature = base64Url(sign.sign(key.private_key));
    const assertion = `${header}.${claimSet}.${signature}`;

    const res = await fetchWithRetry(key.token_uri || "https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
      timeoutMs,
      retries: 2,
    });

    if (!res.ok) {
      return { token: null, reason: `OAuth token exchange failed with HTTP ${res.status}` };
    }
    const data = (await res.json()) as { access_token?: string };
    return data.access_token
      ? { token: data.access_token }
      : { token: null, reason: "OAuth response missing access_token" };
  }

  // 2. Fall back to Desktop OAuth 2.0 (DPAPI-protected tokens + auto refresh)
  if (hasDesktopOAuthConfigured(baseDir)) {
    return refreshDesktopOAuthToken(baseDir, timeoutMs);
  }

  return {
    token: null,
    reason: "Neither Service Account nor Desktop OAuth credentials are configured",
  };
}
