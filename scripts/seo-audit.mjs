// scripts/seo-audit.mjs
// Reusable Phase 1 technical SEO audit tool for TNWebz (Node 20+, zero extra deps).
// Usage:
//   node scripts/seo-audit.mjs [baseUrl]
//   node scripts/seo-audit.mjs http://127.0.0.1:3020
//   node scripts/seo-audit.mjs https://tnwebz.com

import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const PUBLIC_ORIGIN = "https://tnwebz.com";
const BASE = (process.argv[2] || "http://127.0.0.1:3000").replace(/\/+$/, "");
const OUTDATED_PRICE_RE = /(?:₹|Rs\.?\s*|\b)(?:3,?999|4,?000)\b/;
const REPORTS_DIR = resolve(process.cwd(), "reports");

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function getAttr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = tag.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function extractMeta(html, key) {
  const metas = html.match(/<meta\s[^>]*>/gi) || [];
  const results = [];
  for (const tag of metas) {
    const name = (getAttr(tag, "name") || getAttr(tag, "property") || "").toLowerCase();
    if (name === key.toLowerCase()) {
      results.push(getAttr(tag, "content") || "");
    }
  }
  return results;
}

function extractCanonicals(html) {
  const links = html.match(/<link\s[^>]*>/gi) || [];
  const out = [];
  for (const tag of links) {
    const rel = (getAttr(tag, "rel") || "").toLowerCase().split(/\s+/);
    if (rel.includes("canonical")) {
      out.push(getAttr(tag, "href") || "");
    }
  }
  return out;
}

function extractLinksByRegion(html, pagePath) {
  const regions = { header: [], footer: [], breadcrumb: [], main: [] };
  const pushLinks = (chunk, bucket) => {
    const anchors = chunk.match(/<a\s[^>]*>/gi) || [];
    for (const a of anchors) {
      const href = getAttr(a, "href");
      if (!href || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:") || href.startsWith("#")) continue;
      let u;
      try {
        u = new URL(href, PUBLIC_ORIGIN + pagePath);
      } catch {
        continue;
      }
      if (u.origin !== PUBLIC_ORIGIN) continue;
      const cleanPath = u.pathname === "" ? "/" : u.pathname;
      bucket.push(cleanPath);
    }
  };

  const headerMatch = html.match(/<header[\s\S]*?<\/header>/gi) || [];
  headerMatch.forEach((c) => pushLinks(c, regions.header));

  const footerMatch = html.match(/<footer[\s\S]*?<\/footer>/gi) || [];
  footerMatch.forEach((c) => pushLinks(c, regions.footer));

  const crumbMatch = html.match(/<nav[^>]*aria-label=["']Breadcrumb["'][\s\S]*?<\/nav>/gi) || [];
  crumbMatch.forEach((c) => pushLinks(c, regions.breadcrumb));

  const mainMatch = html.match(/<main[\s\S]*?<\/main>/gi) || [];
  mainMatch.forEach((c) => pushLinks(c, regions.main));

  return regions;
}

function extractJsonLd(html) {
  const scripts = html.match(/<script\s[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  const parsed = [];
  const errors = [];
  for (const s of scripts) {
    const inner = s.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "").trim();
    try {
      const data = JSON.parse(inner);
      const nodes = Array.isArray(data) ? data : [data];
      parsed.push(...nodes);
    } catch (e) {
      errors.push(e.message);
    }
  }
  return { nodes: parsed, errors };
}

async function fetchWithRedirects(path) {
  const chain = [];
  let current = BASE + path;
  for (let i = 0; i < 6; i++) {
    const res = await fetch(current, { redirect: "manual", headers: { "User-Agent": "TNWebz-SEO-Audit-Node/1.0" } });
    chain.push({ url: current, status: res.status });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return { res, chain, body: "" };
      current = new URL(loc, current).toString();
      continue;
    }
    const body = await res.text();
    return { res, chain, body };
  }
  throw new Error(`Too many redirects for ${path}`);
}

async function main() {
  console.log(`Running TNWebz Technical SEO Audit against ${BASE} ...`);
  const errors = [];
  const warnings = [];
  const passed = [];

  // 1. robots.txt
  const robots = await fetchWithRedirects("/robots.txt");
  if (robots.res.status !== 200) {
    errors.push(`/robots.txt returned HTTP ${robots.res.status}`);
  } else {
    passed.push("/robots.txt returned HTTP 200");
    if (!robots.body.includes("https://tnwebz.com/sitemap.xml")) {
      errors.push("/robots.txt missing canonical sitemap directive");
    } else {
      passed.push("/robots.txt references https://tnwebz.com/sitemap.xml");
    }
    if (/Disallow:\s*\/_next\//i.test(robots.body)) {
      errors.push("/robots.txt blocks /_next/ assets");
    }
  }

  // 2. sitemap.xml
  const sm = await fetchWithRedirects("/sitemap.xml");
  if (sm.res.status !== 200) {
    throw new Error(`/sitemap.xml returned HTTP ${sm.res.status}`);
  }
  const contentType = sm.res.headers.get("content-type") || "";
  if (!contentType.includes("xml")) {
    warnings.push(`/sitemap.xml unexpected content-type: ${contentType}`);
  }
  const urlMatches = [...sm.body.matchAll(/<url>([\s\S]*?)<\/url>/gi)];
  const sitemapEntries = [];
  const sitemapSet = new Set();
  for (const m of urlMatches) {
    const loc = (m[1].match(/<loc>(.*?)<\/loc>/i) || [])[1]?.trim() || "";
    const lastmod = (m[1].match(/<lastmod>(.*?)<\/lastmod>/i) || [])[1]?.trim() || "";
    let u;
    try {
      u = new URL(loc);
    } catch {
      errors.push(`Invalid sitemap URL: ${loc}`);
      continue;
    }
    if (u.origin !== PUBLIC_ORIGIN) {
      errors.push(`Non-main-domain URL in sitemap: ${loc}`);
    }
    if (sitemapSet.has(u.pathname)) {
      errors.push(`Duplicate URL in sitemap: ${loc}`);
    }
    sitemapSet.add(u.pathname);
    sitemapEntries.push({ path: u.pathname || "/", loc, lastmod });
  }
  const lastmodUnique = new Set(sitemapEntries.map((e) => e.lastmod).filter(Boolean));
  if (lastmodUnique.size > 1) {
    passed.push(`sitemap.xml uses differentiated lastmod dates (${lastmodUnique.size} unique dates)`);
  } else {
    warnings.push(`sitemap.xml has only ${lastmodUnique.size} unique lastmod value(s)`);
  }

  // 3. Crawl all sitemap pages
  const pageReports = [];
  const titleMap = new Map();
  const descMap = new Map();
  const incomingLinks = new Map();
  const contextualLinks = new Map();
  const allInternalGraph = new Map();
  const brokenLinks = [];

  for (const entry of sitemapEntries) {
    const p = entry.path;
    const { res, chain, body } = await fetchWithRedirects(p);
    const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripTags(titleMatch[1]) : "";
    const descs = extractMeta(body, "description");
    const desc = descs[0] || "";
    const canonicals = extractCanonicals(body);
    const canonical = canonicals[0] || "";
    const h1s = [...body.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripTags(m[1])).filter(Boolean);
    const robotsMeta = extractMeta(body, "robots").join(", ");
    const xRobots = res.headers.get("x-robots-tag") || "";
    const viewport = extractMeta(body, "viewport")[0] || "";
    const ogTitle = extractMeta(body, "og:title")[0] || "";
    const ogDesc = extractMeta(body, "og:description")[0] || "";
    const ogUrl = extractMeta(body, "og:url")[0] || "";
    const imgs = body.match(/<img\s[^>]*>/gi) || [];
    const imgsMissingAlt = imgs.filter((tag) => getAttr(tag, "alt") === null).length;
    const { nodes: schemaNodes, errors: schemaErrors } = extractJsonLd(body);
    const regions = extractLinksByRegion(body, p);
    const allOut = new Set([...regions.header, ...regions.footer, ...regions.breadcrumb, ...regions.main]);
    allInternalGraph.set(p, [...allOut]);

    for (const target of allOut) {
      incomingLinks.set(target, (incomingLinks.get(target) || 0) + 1);
    }
    for (const target of new Set(regions.main)) {
      contextualLinks.set(target, (contextualLinks.get(target) || 0) + 1);
    }

    const visibleText = stripTags(body);
    const hasOutdatedPrice = OUTDATED_PRICE_RE.test(visibleText);
    const hasLocalhost = body.includes("http://localhost") || body.includes("http://127.0.0.1");
    const dupBrandSuffix = /TNWebz\s*[|—-]\s*TNWebz/i.test(title);

    if (res.status !== 200) errors.push(`${p}: HTTP ${res.status}`);
    if (chain.length > 1) warnings.push(`${p}: redirect chain (${chain.map((c) => c.status).join("->")})`);
    if (!title) errors.push(`${p}: missing <title>`);
    if (dupBrandSuffix) errors.push(`${p}: duplicate brand suffix in title ("${title}")`);
    if (!desc) errors.push(`${p}: missing meta description`);
    if (canonicals.length !== 1 || canonical !== (p === "/" ? PUBLIC_ORIGIN : PUBLIC_ORIGIN + p)) {
      errors.push(`${p}: unexpected canonical "${canonical}"`);
    }
    if (h1s.length !== 1) errors.push(`${p}: expected 1 H1, found ${h1s.length}`);
    if (/noindex/i.test(robotsMeta) || /noindex/i.test(xRobots)) {
      errors.push(`${p}: unintended noindex directive`);
    }
    if (!viewport.includes("width=device-width")) errors.push(`${p}: missing mobile viewport`);
    if (!ogTitle || !ogDesc || !ogUrl) warnings.push(`${p}: incomplete Open Graph tags`);
    if (imgsMissingAlt > 0) warnings.push(`${p}: ${imgsMissingAlt} image(s) missing alt attribute`);
    if (schemaErrors.length > 0) errors.push(`${p}: invalid JSON-LD (${schemaErrors.join("; ")})`);
    if (schemaNodes.length === 0 && !p.startsWith("/privacy") && !p.startsWith("/terms") && !p.startsWith("/refund") && !p.startsWith("/payment")) {
      warnings.push(`${p}: no JSON-LD structured data found`);
    }
    if (hasOutdatedPrice) errors.push(`${p}: outdated pricing reference detected (3999/4000)`);
    if (hasLocalhost) errors.push(`${p}: localhost URL found in rendered HTML`);

    const tKey = title.toLowerCase();
    if (titleMap.has(tKey)) errors.push(`${p}: duplicate title with ${titleMap.get(tKey)} ("${title}")`);
    else titleMap.set(tKey, p);

    const dKey = desc.toLowerCase();
    if (descMap.has(dKey)) errors.push(`${p}: duplicate description with ${descMap.get(dKey)}`);
    else descMap.set(dKey, p);

    for (const target of allOut) {
      if (!sitemapSet.has(target)) {
        brokenLinks.push({ source: p, target });
      }
    }

    pageReports.push({
      path: p,
      status: res.status,
      title,
      titleLength: title.length,
      descriptionLength: desc.length,
      canonical,
      h1Count: h1s.length,
      h1: h1s[0] || "",
      robots: robotsMeta || "default",
      schemaCount: schemaNodes.length,
      headerLinks: regions.header.length,
      footerLinks: regions.footer.length,
      mainLinks: regions.main.length,
      breadcrumbLinks: regions.breadcrumb.length,
      imgsMissingAlt,
      lastmod: entry.lastmod,
      hasOutdatedPrice,
    });
  }

  // 4. BFS click depth from homepage
  const depth = new Map([["/", 0]]);
  const queue = ["/"];
  while (queue.length > 0) {
    const cur = queue.shift();
    const d = depth.get(cur);
    for (const next of allInternalGraph.get(cur) || []) {
      if (sitemapSet.has(next) && !depth.has(next)) {
        depth.set(next, d + 1);
        queue.push(next);
      }
    }
  }

  const orphans = sitemapEntries.map((e) => e.path).filter((p) => p !== "/" && !depth.has(p));
  if (orphans.length > 0) {
    errors.push(`Orphan pages unreachable from /: ${orphans.join(", ")}`);
  } else {
    passed.push("Zero orphan pages (all sitemap URLs reachable from /)");
  }

  const depths = [...depth.values()];
  const avgDepth = depths.length ? (depths.reduce((a, b) => a + b, 0) / depths.length).toFixed(2) : "N/A";

  // Check homepage main contextual links to all 8 services
  const homeMainLinks = new Set(extractLinksByRegion((await fetchWithRedirects("/")).body, "/").main);
  const requiredHomeServices = [
    "/services",
    "/services/website-development",
    "/services/business-website-development",
    "/services/ecommerce-development",
    "/services/mobile-app-development",
    "/services/web-application-development",
    "/services/custom-software-development",
    "/services/website-redesign",
    "/services/website-maintenance",
  ];
  const missingHomeServices = requiredHomeServices.filter((s) => !homeMainLinks.has(s));
  if (missingHomeServices.length > 0) {
    errors.push(`Homepage <main> missing links to: ${missingHomeServices.join(", ")}`);
  } else {
    passed.push("All 8 service pages + /services linked directly from homepage <main>");
  }

  if (brokenLinks.length > 0) {
    const uniqueBroken = [...new Set(brokenLinks.map((b) => `${b.source} -> ${b.target}`))];
    warnings.push(`Internal links not in sitemap (${uniqueBroken.length}): ${uniqueBroken.slice(0, 10).join(", ")}`);
  } else {
    passed.push("Zero broken or non-sitemap internal links");
  }

  for (const pr of pageReports) {
    pr.clickDepth = depth.get(pr.path) ?? null;
    pr.incomingLinks = incomingLinks.get(pr.path) || 0;
    pr.contextualIncomingLinks = contextualLinks.get(pr.path) || 0;
  }

  const summary = {
    auditedAt: new Date().toISOString(),
    targetOrigin: BASE,
    totalSitemapUrls: sitemapEntries.length,
    totalIndexablePages: pageReports.filter((p) => p.status === 200 && !/noindex/i.test(p.robots)).length,
    validCanonicals: pageReports.filter((p) => p.canonical === (p.path === "/" ? PUBLIC_ORIGIN : PUBLIC_ORIGIN + p.path)).length,
    missingMetadata: pageReports.filter((p) => !p.title || !p.descriptionLength).length,
    duplicateMetadata: errors.filter((e) => e.includes("duplicate title") || e.includes("duplicate description")).length,
    brokenLinksCount: brokenLinks.length,
    orphanPagesCount: orphans.length,
    averageClickDepth: Number(avgDepth),
    pagesWithoutSchema: pageReports.filter((p) => p.schemaCount === 0).length,
    pricingInconsistencies: pageReports.filter((p) => p.hasOutdatedPrice).length,
    criticalErrorsCount: errors.length,
    warningsCount: warnings.length,
    passedChecksCount: passed.length,
  };

  mkdirSync(REPORTS_DIR, { recursive: true });

  // JSON report
  writeFileSync(
    resolve(REPORTS_DIR, "seo-audit.json"),
    JSON.stringify({ summary, passed, warnings, errors, pages: pageReports }, null, 2),
    "utf-8"
  );

  // CSV report
  const csvHeader = "path,status,clickDepth,incomingLinks,contextualIncomingLinks,titleLength,descriptionLength,h1Count,schemaCount,mainLinks,lastmod,hasOutdatedPrice,canonical";
  const csvRows = pageReports.map((p) =>
    [p.path, p.status, p.clickDepth ?? "", p.incomingLinks, p.contextualIncomingLinks, p.titleLength, p.descriptionLength, p.h1Count, p.schemaCount, p.mainLinks, p.lastmod, p.hasOutdatedPrice, p.canonical]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",")
  );
  writeFileSync(resolve(REPORTS_DIR, "seo-audit.csv"), [csvHeader, ...csvRows].join("\n"), "utf-8");

  // Markdown report
  const md = [
    `# TNWebz Technical SEO Audit Report`,
    ``,
    `- **Audited At:** ${summary.auditedAt}`,
    `- **Target Origin:** ${summary.targetOrigin}`,
    `- **Total Sitemap URLs:** ${summary.totalSitemapUrls}`,
    `- **Total Indexable Pages:** ${summary.totalIndexablePages}`,
    `- **Valid Canonicals:** ${summary.validCanonicals}/${summary.totalSitemapUrls}`,
    `- **Missing Metadata:** ${summary.missingMetadata}`,
    `- **Duplicate Metadata:** ${summary.duplicateMetadata}`,
    `- **Broken/Non-Sitemap Links:** ${summary.brokenLinksCount}`,
    `- **Orphan Pages:** ${summary.orphanPagesCount}`,
    `- **Average Click Depth from /:** ${summary.averageClickDepth}`,
    `- **Pricing Inconsistencies:** ${summary.pricingInconsistencies}`,
    `- **Critical Errors:** ${summary.criticalErrorsCount}`,
    `- **Warnings:** ${summary.warningsCount}`,
    ``,
    `## Passed Checks`,
    ...passed.map((p) => `- ✅ ${p}`),
    ``,
    `## Warnings (${warnings.length})`,
    ...(warnings.length ? warnings.map((w) => `- ⚠️ ${w}`) : ["- None"]),
    ``,
    `## Critical Errors (${errors.length})`,
    ...(errors.length ? errors.map((e) => `- ❌ ${e}`) : ["- None"]),
    ``,
    `## Page Summary`,
    `| Path | Status | Depth | Incoming (Ctx) | H1 | Schema | Main Links | Lastmod |`,
    `|---|---|---|---|---|---|---|---|`,
    ...pageReports.map((p) => `| ${p.path} | ${p.status} | ${p.clickDepth ?? "-"} | ${p.incomingLinks} (${p.contextualIncomingLinks}) | ${p.h1Count} | ${p.schemaCount} | ${p.mainLinks} | ${p.lastmod || "-"} |`),
  ].join("\n");
  writeFileSync(resolve(REPORTS_DIR, "seo-audit.md"), md, "utf-8");

  console.log(`\nSummary: ${summary.totalSitemapUrls} URLs, ${summary.criticalErrorsCount} critical error(s), ${summary.warningsCount} warning(s), avg click depth ${summary.averageClickDepth}.`);
  if (errors.length) {
    console.error("\nCRITICAL ERRORS:");
    errors.forEach((e) => console.error("  -", e));
    process.exit(1);
  }
  if (warnings.length) {
    console.warn("\nWARNINGS:");
    warnings.forEach((w) => console.warn("  -", w));
  }
}

main().catch((err) => {
  console.error("Audit failed:", err);
  process.exit(1);
});
