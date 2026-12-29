import { createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fetchWithRetry } from "../utils/http.ts";

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export async function getGoogleAccessToken(
  keyPath: string,
  scopes: string[],
  timeoutMs = 10000
): Promise<{ token: string | null; reason?: string }> {
  if (!keyPath || !existsSync(keyPath)) {
    return { token: null, reason: "GOOGLE_SERVICE_ACCOUNT_KEY_PATH not configured or file missing" };
  }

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
