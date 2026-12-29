export interface HttpRequestOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
  baseDelayMs?: number;
}

export async function fetchWithRetry(
  url: string,
  options: HttpRequestOptions = {}
): Promise<Response> {
  const {
    timeoutMs = 10000,
    retries = 3,
    baseDelayMs = 400,
    ...fetchInit
  } = options;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        ...fetchInit,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          const retryAfter = Number(res.headers.get("retry-after") || "0") * 1000;
          const jitter = Math.floor(Math.random() * 200);
          const delay = Math.max(retryAfter, baseDelayMs * 2 ** attempt) + jitter;
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        const jitter = Math.floor(Math.random() * 200);
        const delay = baseDelayMs * 2 ** attempt + jitter;
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
