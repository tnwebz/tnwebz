import { createHash } from "node:crypto";
import type { AutopilotConfig, CrawledPage } from "../types.ts";
import { fetchWithRetry } from "../utils/http.ts";

const OUTDATED_PRICE_RE = /(?:₹|Rs\.?\s*|\b)(?:3,?999|4,?000)\b/;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = tag.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function extractMeta(html: string, key: string): string[] {
  const metas = html.match(/<meta\s[^>]*>/gi) || [];
  const out: string[] = [];
  for (const tag of metas) {
    const name = (getAttr(tag, "name") || getAttr(tag, "property") || "").toLowerCase();
    if (name === key.toLowerCase()) out.push(getAttr(tag, "content") || "");
  }
  return out;
}

function extractCanonical(html: string): string | null {
  const links = html.match(/<link\s[^>]*>/gi) || [];
  for (const tag of links) {
    const rel = (getAttr(tag, "rel") || "").toLowerCase().split(/\s+/);
    if (rel.includes("canonical")) return getAttr(tag, "href") || null;
  }
  return null;
}

function extractJsonLdInfo(html: string, visibleText: string) {
  const scripts = html.match(/<script\s[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  const types: string[] = [];
  let faqCount = 0;
  let faqMismatch = false;
  const serializedNodes: string[] = [];

  for (const s of scripts) {
    const inner = s.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "").trim();
    try {
      const parsed = JSON.parse(inner);
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const node of nodes) {
        if (node && typeof node === "object") {
          const t = (node as Record<string, unknown>)["@type"];
          if (typeof t === "string") types.push(t);
          else if (Array.isArray(t)) types.push(...t.map(String));

          if (t === "FAQPage" && Array.isArray((node as Record<string, unknown>).mainEntity)) {
            const entities = (node as Record<string, { name?: string; acceptedAnswer?: { text?: string } }>).mainEntity;
            faqCount += entities.length;
            for (const q of entities) {
              const ans = q?.acceptedAnswer?.text || "";
              if (!ans || !visibleText.includes(ans.replace(/\s+/g, " ").trim())) {
                faqMismatch = true;
              }
            }
          }
          serializedNodes.push(JSON.stringify(node));
        }
      }
    } catch {
      types.push("INVALID_JSONLD");
    }
  }
  return { types, faqCount, faqMismatch, schemaHash: sha256(serializedNodes.join("|")) };
}

export function normalizeUrlForSite(rawHref: string, currentUrl: string, origin: string): string | null {
  if (!rawHref || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:") || rawHref.startsWith("javascript:") || rawHref.startsWith("#")) {
    return null;
  }
  try {
    const u = new URL(rawHref, currentUrl);
    if (u.origin !== origin) return null;
    if (u.pathname.startsWith("/api/") || u.pathname.startsWith("/admin") || u.pathname.startsWith("/_next/")) {
      return null;
    }
    return `${origin}${u.pathname === "" ? "/" : u.pathname}`;
  } catch {
    return null;
  }
}

export async function crawlWebsite(
  config: AutopilotConfig,
  maxPages = 150
): Promise<{
  pages: CrawledPage[];
  robotsOk: boolean;
  llmsTxtOk: boolean;
  sitemapUrls: Set<string>;
}> {
  const origin = config.siteUrl;
  const sitemapUrls = new Set<string>();

  // 1. robots.txt & llms.txt checks
  let robotsOk = false;
  let llmsTxtOk = false;
  try {
    const rob = await fetchWithRetry(`${origin}/robots.txt`, { timeoutMs: config.apiTimeoutMs, retries: 1 });
    robotsOk = rob.ok;
  } catch {
    robotsOk = false;
  }
  try {
    const llms = await fetchWithRetry(`${origin}/llms.txt`, { timeoutMs: config.apiTimeoutMs, retries: 1 });
    llmsTxtOk = llms.ok;
  } catch {
    llmsTxtOk = false;
  }

  // 2. Discover sitemap URLs
  try {
    const smRes = await fetchWithRetry(`${origin}/sitemap.xml`, { timeoutMs: config.apiTimeoutMs, retries: config.retryLimit });
    if (smRes.ok) {
      const xml = await smRes.text();
      for (const m of xml.matchAll(/<loc>(.*?)<\/loc>/gi)) {
        const clean = normalizeUrlForSite(m[1].trim(), origin, origin);
        if (clean) sitemapUrls.add(clean);
      }
    }
  } catch {
    // Continue crawling from /
  }

  const queue: { url: string; depth: number }[] = [{ url: `${origin}/`, depth: 0 }];
  for (const u of sitemapUrls) {
    if (u !== `${origin}/`) queue.push({ url: u, depth: 99 });
  }

  const visited = new Set<string>();
  const depthMap = new Map<string, number>([[`${origin}/`, 0]]);
  const pages: CrawledPage[] = [];
  const inboundCount = new Map<string, number>();

  while (queue.length > 0 && pages.length < maxPages) {
    const batch = queue.splice(0, config.crawlConcurrency).filter((item) => {
      if (visited.has(item.url)) return false;
      visited.add(item.url);
      return true;
    });

    if (batch.length === 0) continue;

    await Promise.all(
      batch.map(async (item) => {
        const t0 = Date.now();
        let res: Response;
        try {
          res = await fetchWithRetry(item.url, {
            redirect: "manual",
            timeoutMs: config.apiTimeoutMs,
            retries: config.retryLimit,
            headers: { "User-Agent": "TNWebz-Autopilot/1.0" },
          });
        } catch {
          pages.push({
            url: item.url,
            path: new URL(item.url).pathname || "/",
            status: 0,
            responseTimeMs: Date.now() - t0,
            redirectDestination: null,
            canonicalUrl: null,
            title: "",
            metaDescription: "",
            h1Count: 0,
            h1Text: "",
            headingsJson: "[]",
            contentLength: 0,
            contentFingerprint: sha256("ERR"),
            metadataFingerprint: sha256("ERR"),
            linksFingerprint: sha256("ERR"),
            schemaFingerprint: sha256("ERR"),
            indexable: false,
            robotsDirectives: "",
            schemaTypes: [],
            faqCount: 0,
            faqMismatch: false,
            inboundLinks: 0,
            outboundLinks: [],
            brokenOutboundLinks: [],
            imgsMissingAlt: 0,
            inSitemap: sitemapUrls.has(item.url),
            clickDepth: depthMap.get(item.url) ?? null,
            lastModifiedHeader: null,
            hasOutdatedPrice: false,
            hasLocalhostRef: false,
            hasDuplicateBrandSuffix: false,
          });
          return;
        }

        const elapsed = Date.now() - t0;
        const redirectDestination = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
        const html = res.status === 200 ? await res.text() : "";
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const title = titleMatch ? stripTags(titleMatch[1]) : "";
        const metaDescription = extractMeta(html, "description")[0] || "";
        const canonicalUrl = extractCanonical(html);
        const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripTags(m[1])).filter(Boolean);
        const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
        const mainText = stripTags(mainMatch ? mainMatch[0] : html);
        const visibleText = stripTags(html);
        const robotsMeta = extractMeta(html, "robots").join(", ");
        const xRobots = res.headers.get("x-robots-tag") || "";
        const indexable = res.status === 200 && !/noindex/i.test(robotsMeta) && !/noindex/i.test(xRobots);
        const jsonLd = extractJsonLdInfo(html, visibleText);

        const outboundSet = new Set<string>();
        for (const a of html.match(/<a\s[^>]*>/gi) || []) {
          const href = getAttr(a, "href");
          if (!href) continue;
          const norm = normalizeUrlForSite(href, item.url, origin);
          if (norm) {
            outboundSet.add(norm);
            inboundCount.set(norm, (inboundCount.get(norm) || 0) + 1);
            if (!depthMap.has(norm) || depthMap.get(norm)! > item.depth + 1) {
              depthMap.set(norm, item.depth + 1);
            }
            if (!visited.has(norm) && !queue.some((q) => q.url === norm)) {
              queue.push({ url: norm, depth: item.depth + 1 });
            }
          }
        }

        const imgs = html.match(/<img\s[^>]*>/gi) || [];
        const imgsMissingAlt = imgs.filter((tag) => getAttr(tag, "alt") === null).length;

        const outboundLinks = [...outboundSet].sort();

        pages.push({
          url: item.url,
          path: new URL(item.url).pathname || "/",
          status: res.status,
          responseTimeMs: elapsed,
          redirectDestination,
          canonicalUrl,
          title,
          metaDescription,
          h1Count: h1s.length,
          h1Text: h1s[0] || "",
          headingsJson: JSON.stringify(h1s),
          contentLength: mainText.length,
          contentFingerprint: sha256(mainText),
          metadataFingerprint: sha256(`${title}|${metaDescription}|${canonicalUrl || ""}|${robotsMeta}`),
          linksFingerprint: sha256(outboundLinks.join("|")),
          schemaFingerprint: jsonLd.schemaHash,
          indexable,
          robotsDirectives: [robotsMeta, xRobots].filter(Boolean).join("; "),
          schemaTypes: jsonLd.types,
          faqCount: jsonLd.faqCount,
          faqMismatch: jsonLd.faqMismatch,
          inboundLinks: 0,
          outboundLinks,
          brokenOutboundLinks: [],
          imgsMissingAlt,
          inSitemap: sitemapUrls.has(item.url),
          clickDepth: depthMap.get(item.url) ?? null,
          lastModifiedHeader: res.headers.get("last-modified"),
          hasOutdatedPrice: OUTDATED_PRICE_RE.test(visibleText),
          hasLocalhostRef: html.includes("http://localhost") || html.includes("http://127.0.0.1"),
          hasDuplicateBrandSuffix: /TNWebz\s*[|—-]\s*TNWebz/i.test(title),
        });
      })
    );

    if (config.requestDelayMs > 0) {
      await new Promise((r) => setTimeout(r, config.requestDelayMs));
    }
  }

  const statusMap = new Map(pages.map((p) => [p.url, p.status]));
  for (const p of pages) {
    p.inboundLinks = inboundCount.get(p.url) || 0;
    p.clickDepth = depthMap.get(p.url) ?? p.clickDepth;
    p.brokenOutboundLinks = p.outboundLinks.filter((t) => {
      const s = statusMap.get(t);
      return s !== undefined && (s === 0 || s >= 400);
    });
  }

  return { pages, robotsOk, llmsTxtOk, sitemapUrls };
}
