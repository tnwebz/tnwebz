// scripts/indexnow.mjs
// Official IndexNow helper for TNWebz (Bing, Yandex, Seznam, Naver).
// Note: IndexNow does NOT submit URLs to Google Search Console.
// Defaults to DRY-RUN mode; requires --submit and INDEXNOW_KEY env var for live submission.
//
// Usage:
//   node scripts/indexnow.mjs --dry-run --sitemap http://127.0.0.1:3058/sitemap.xml
//   INDEXNOW_KEY=yourkey node scripts/indexnow.mjs --submit --urls /pricing,/blog,/locations/omr

const HOST = "tnwebz.com";
const PUBLIC_ORIGIN = `https://${HOST}`;
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

function parseArgs(argv) {
  const args = {
    submit: argv.includes("--submit"),
    dryRun: argv.includes("--dry-run") || !argv.includes("--submit"),
    sitemap: `${PUBLIC_ORIGIN}/sitemap.xml`,
    urls: [],
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--sitemap" && argv[i + 1]) {
      args.sitemap = argv[++i];
    } else if (argv[i] === "--urls" && argv[i + 1]) {
      args.urls = argv[++i]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return args;
}

function isEligibleMainDomainUrl(raw) {
  let u;
  try {
    u = new URL(raw, PUBLIC_ORIGIN);
  } catch {
    return null;
  }
  if (u.origin !== PUBLIC_ORIGIN) return null;
  if (u.pathname.startsWith("/api/") || u.pathname.startsWith("/admin")) return null;
  return `${PUBLIC_ORIGIN}${u.pathname === "" ? "/" : u.pathname}`;
}

async function loadFromSitemap(sitemapUrl) {
  const res = await fetch(sitemapUrl, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Failed to fetch sitemap ${sitemapUrl}: HTTP ${res.status}`);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/gi)].map((m) => m[1].trim());
  return locs.map(isEligibleMainDomainUrl).filter(Boolean);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const key = process.env.INDEXNOW_KEY || "";

  const candidates = args.urls.length
    ? args.urls.map(isEligibleMainDomainUrl).filter(Boolean)
    : await loadFromSitemap(args.sitemap);

  const urlList = [...new Set(candidates)];
  if (urlList.length === 0) {
    console.log("No eligible TNWebz main-domain URLs found.");
    return;
  }

  const payload = {
    host: HOST,
    key: key || "<SET_INDEXNOW_KEY>",
    keyLocation: `${PUBLIC_ORIGIN}/${key || "<SET_INDEXNOW_KEY>"}.txt`,
    urlList,
  };

  if (args.dryRun) {
    console.log("[DRY-RUN] IndexNow payload prepared (no external request sent):");
    console.log(`  Endpoint: ${INDEXNOW_ENDPOINT}`);
    console.log(`  Eligible URLs: ${urlList.length}`);
    console.log(`  Sample: ${urlList.slice(0, 5).join(", ")}`);
    return;
  }

  if (!key) {
    throw new Error("INDEXNOW_KEY environment variable is required when using --submit.");
  }

  const keyCheck = await fetch(payload.keyLocation, { signal: AbortSignal.timeout(8000) });
  if (!keyCheck.ok) {
    throw new Error(`Key file verification failed at ${payload.keyLocation} (HTTP ${keyCheck.status}). Deploy public/${key}.txt first.`);
  }

  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  console.log(`IndexNow response: HTTP ${res.status}`);
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`IndexNow submission error: ${txt}`);
  }
}

main().catch((err) => {
  console.error("IndexNow error:", err.message);
  process.exit(1);
});
