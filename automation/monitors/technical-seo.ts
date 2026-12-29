import type {
  AutopilotConfig,
  CrawledPage,
  DetectedIssue,
  IssueLifecycle,
} from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";
import { fetchWithRetry } from "../utils/http.ts";

export interface PreviousPageSnapshot {
  url: string;
  status: number;
  contentFingerprint: string;
  metadataFingerprint: string;
  linksFingerprint: string;
  schemaFingerprint: string;
}

export interface DetectedChange {
  url: string;
  changeType:
    | "NEW_PAGE"
    | "REMOVED_PAGE"
    | "CONTENT_CHANGED"
    | "METADATA_CHANGED"
    | "LINKS_CHANGED"
    | "SCHEMA_CHANGED"
    | "STATUS_CHANGED";
  details: string;
}

export function analyzeCrawledPages(
  pages: CrawledPage[],
  previousSnapshots: Map<string, PreviousPageSnapshot>,
  sitemapUrls: string[],
  _config: AutopilotConfig
): { issues: DetectedIssue[]; changes: DetectedChange[] } {
  const issues: DetectedIssue[] = [];
  const changes: DetectedChange[] = [];

  const titleToUrls = new Map<string, string[]>();
  const descToUrls = new Map<string, string[]>();
  const currentUrls = new Set<string>();

  for (const page of pages) {
    currentUrls.add(page.url);

    if (page.status >= 500 || page.status === 0) {
      issues.push({
        ruleId: "HTTP_ERROR_5XX",
        url: page.url,
        severity: "CRITICAL",
        title: `Server/network error (HTTP ${page.status})`,
        description: "Page returned a 5xx status or failed to respond during crawl.",
        evidence: `HTTP ${page.status} in ${page.responseTimeMs}ms`,
        status: "OPEN",
      });
    } else if (page.status >= 400) {
      issues.push({
        ruleId: "HTTP_ERROR_4XX",
        url: page.url,
        severity: "HIGH",
        title: `Client error (HTTP ${page.status})`,
        description: "Page returned a 4xx status code.",
        evidence: `HTTP ${page.status}`,
        status: "HIGH" === "HIGH" ? "CONFIRMED" : "OPEN",
      });
    }

    if (page.status >= 200 && page.status < 300) {
      if (!page.indexable) {
        issues.push({
          ruleId: "UNEXPECTED_NOINDEX",
          url: page.url,
          severity: "CRITICAL",
          title: "Page has noindex directive",
          description: "Public page contains a noindex directive in meta robots or X-Robots-Tag.",
          evidence: `robotsDirectives="${page.robotsDirectives}"`,
          status: "CONFIRMED",
        });
      }

      if (!page.canonicalUrl) {
        issues.push({
          ruleId: "MISSING_CANONICAL",
          url: page.url,
          severity: "HIGH",
          title: "Missing canonical link",
          description: "Page does not declare a rel=canonical URL.",
          evidence: `url=${page.url}`,
          status: "CONFIRMED",
        });
      } else if (page.canonicalUrl.replace(/\/+$/, "") !== page.url.replace(/\/+$/, "")) {
        issues.push({
          ruleId: "CANONICAL_MISMATCH",
          url: page.url,
          severity: "HIGH",
          title: "Canonical URL mismatch",
          description: "Page canonical URL does not match the crawled URL.",
          evidence: `canonical="${page.canonicalUrl}" vs url="${page.url}"`,
          status: "CONFIRMED",
        });
      }

      if (!page.title.trim()) {
        issues.push({
          ruleId: "MISSING_TITLE",
          url: page.url,
          severity: "HIGH",
          title: "Missing page title",
          description: "Page has an empty or missing <title> element.",
          evidence: `path=${page.path}`,
          status: "CONFIRMED",
        });
      } else {
        const key = page.title.trim().toLowerCase();
        const list = titleToUrls.get(key) ?? [];
        list.push(page.url);
        titleToUrls.set(key, list);
      }

      if (!page.metaDescription.trim()) {
        issues.push({
          ruleId: "MISSING_META_DESC",
          url: page.url,
          severity: "MEDIUM",
          title: "Missing meta description",
          description: "Page has an empty or missing meta description.",
          evidence: `path=${page.path}`,
          status: "CONFIRMED",
        });
      } else {
        const key = page.metaDescription.trim().toLowerCase();
        const list = descToUrls.get(key) ?? [];
        list.push(page.url);
        descToUrls.set(key, list);
      }

      if (page.hasDuplicateBrandSuffix) {
        issues.push({
          ruleId: "DUPLICATE_BRAND_SUFFIX",
          url: page.url,
          severity: "LOW",
          title: "Duplicate brand suffix in title",
          description: "Title contains '| TNWebz' more than once.",
          evidence: `title="${page.title}"`,
          status: "CONFIRMED",
        });
      }

      if (page.h1Count === 0) {
        issues.push({
          ruleId: "MISSING_H1",
          url: page.url,
          severity: "HIGH",
          title: "Missing H1 heading",
          description: "Page has no <h1> heading in rendered HTML.",
          evidence: `path=${page.path}`,
          status: "CONFIRMED",
        });
      } else if (page.h1Count > 1) {
        issues.push({
          ruleId: "MULTIPLE_H1",
          url: page.url,
          severity: "MEDIUM",
          title: `Multiple H1 headings (${page.h1Count})`,
          description: "Page contains more than one <h1> heading.",
          evidence: `h1Count=${page.h1Count}`,
          status: "CONFIRMED",
        });
      }

      if (page.hasOutdatedPrice) {
        issues.push({
          ruleId: "OUTDATED_PRICE",
          url: page.url,
          severity: "HIGH",
          title: "Outdated package price detected",
          description: "Page references deprecated price (₹3,999 or ₹4,000).",
          evidence: `path=${page.path}`,
          status: "CONFIRMED",
        });
      }

      if (page.hasLocalhostRef) {
        issues.push({
          ruleId: "LOCALHOST_REFERENCE",
          url: page.url,
          severity: "CRITICAL",
          title: "Localhost reference in rendered HTML",
          description: "Rendered HTML contains localhost or 127.0.0.1.",
          evidence: `path=${page.path}`,
          status: "CONFIRMED",
        });
      }

      if (page.faqMismatch) {
        issues.push({
          ruleId: "FAQ_SCHEMA_MISMATCH",
          url: page.url,
          severity: "MEDIUM",
          title: "FAQPage schema vs visible FAQ mismatch",
          description: "FAQPage JSON-LD questions were not all found in visible HTML.",
          evidence: `faqCount=${page.faqCount}`,
          status: "CONFIRMED",
        });
      }

      if (page.brokenOutboundLinks.length > 0) {
        issues.push({
          ruleId: "BROKEN_INTERNAL_LINK",
          url: page.url,
          severity: "HIGH",
          title: `Broken internal links (${page.brokenOutboundLinks.length})`,
          description: "Page links to internal URLs returning 4xx/5xx.",
          evidence: page.brokenOutboundLinks.slice(0, 5).join(", "),
          status: "CONFIRMED",
        });
      }

      if (page.path !== "/" && page.inboundLinks === 0) {
        issues.push({
          ruleId: "ORPHAN_PAGE",
          url: page.url,
          severity: "MEDIUM",
          title: "Orphan page (0 internal inbound links)",
          description: "Page has no discovered internal links pointing to it.",
          evidence: `inSitemap=${page.inSitemap}`,
          status: "CONFIRMED",
        });
      }

      if (page.clickDepth !== null && page.clickDepth > 4) {
        issues.push({
          ruleId: "DEEP_CLICK_DEPTH",
          url: page.url,
          severity: "LOW",
          title: `Deep click depth (${page.clickDepth})`,
          description: "Page is more than 4 clicks away from the homepage.",
          evidence: `clickDepth=${page.clickDepth}`,
          status: "CONFIRMED",
        });
      }

      if (page.imgsMissingAlt > 0) {
        issues.push({
          ruleId: "MISSING_ALT_TEXT",
          url: page.url,
          severity: "LOW",
          title: `Images missing alt text (${page.imgsMissingAlt})`,
          description: "One or more <img> tags lack an alt attribute.",
          evidence: `imgsMissingAlt=${page.imgsMissingAlt}`,
          status: "CONFIRMED",
        });
      }
    }

    // Change detection against previous snapshot
    const prev = previousSnapshots.get(page.url);
    if (!prev) {
      changes.push({
        url: page.url,
        changeType: "NEW_PAGE",
        details: `Discovered page (HTTP ${page.status})`,
      });
    } else {
      if (prev.status !== page.status) {
        changes.push({
          url: page.url,
          changeType: "STATUS_CHANGED",
          details: `HTTP ${prev.status} -> ${page.status}`,
        });
      }
      if (prev.contentFingerprint !== page.contentFingerprint) {
        changes.push({
          url: page.url,
          changeType: "CONTENT_CHANGED",
          details: "Content fingerprint changed",
        });
      }
      if (prev.metadataFingerprint !== page.metadataFingerprint) {
        changes.push({
          url: page.url,
          changeType: "METADATA_CHANGED",
          details: "Metadata fingerprint changed",
        });
      }
      if (prev.linksFingerprint !== page.linksFingerprint) {
        changes.push({
          url: page.url,
          changeType: "LINKS_CHANGED",
          details: "Internal/external links fingerprint changed",
        });
      }
      if (prev.schemaFingerprint !== page.schemaFingerprint) {
        changes.push({
          url: page.url,
          changeType: "SCHEMA_CHANGED",
          details: "Structured data fingerprint changed",
        });
      }
    }
  }

  for (const [prevUrl] of previousSnapshots) {
    if (!currentUrls.has(prevUrl)) {
      changes.push({
        url: prevUrl,
        changeType: "REMOVED_PAGE",
        details: "Previously tracked URL no longer present in crawl/sitemap",
      });
    }
  }

  for (const [title, urls] of titleToUrls) {
    if (urls.length > 1) {
      for (const url of urls) {
        issues.push({
          ruleId: "DUPLICATE_TITLE",
          url,
          severity: "MEDIUM",
          title: "Duplicate page title",
          description: `Title is shared across ${urls.length} pages.`,
          evidence: `title="${title.slice(0, 60)}"`,
          status: "CONFIRMED",
        });
      }
    }
  }

  for (const [, urls] of descToUrls) {
    if (urls.length > 1) {
      for (const url of urls) {
        issues.push({
          ruleId: "DUPLICATE_META_DESC",
          url,
          severity: "LOW",
          title: "Duplicate meta description",
          description: `Meta description is shared across ${urls.length} pages.`,
          evidence: `sharedCount=${urls.length}`,
          status: "CONFIRMED",
        });
      }
    }
  }

  // Sitemap URLs missing from crawl
  for (const smUrl of sitemapUrls) {
    if (!currentUrls.has(smUrl)) {
      issues.push({
        ruleId: "SITEMAP_URL_UNREACHED",
        url: smUrl,
        severity: "MEDIUM",
        title: "Sitemap URL not crawled",
        description: "URL listed in sitemap.xml was not reached in the crawl.",
        evidence: smUrl,
        status: "OPEN",
      });
    }
  }

  return { issues, changes };
}

export async function confirmTransientIssues(
  issues: DetectedIssue[],
  timeoutMs: number
): Promise<DetectedIssue[]> {
  const confirmed: DetectedIssue[] = [];
  for (const issue of issues) {
    if (issue.ruleId !== "HTTP_ERROR_5XX") {
      confirmed.push(issue);
      continue;
    }
    try {
      const res = await fetchWithRetry(issue.url, { timeoutMs, retries: 1 });
      if (res.status >= 500) {
        confirmed.push({ ...issue, status: "CONFIRMED" });
      } else {
        // Recovered on retry — downgrade to transient note by skipping persistent issue
        continue;
      }
    } catch {
      confirmed.push({ ...issue, status: "CONFIRMED" });
    }
  }
  return confirmed;
}

export function syncIssuesToDb(
  db: AutopilotDatabase,
  siteId: string,
  detected: DetectedIssue[],
  nowIso: string
): { opened: number; confirmed: number; resolved: number; reopened: number } {
  let opened = 0;
  let confirmed = 0;
  let resolved = 0;
  let reopened = 0;

  const detectedKeys = new Set<string>();
  const existingRows = db.db
    .prepare(
      "SELECT id, rule_id, url, status, confirmation_count FROM seo_issues WHERE site_id = ?"
    )
    .all(siteId) as {
    id: number;
    rule_id: string;
    url: string;
    status: IssueLifecycle;
    confirmation_count: number;
  }[];

  const existingByKey = new Map(existingRows.map((r) => [`${r.rule_id}::${r.url}`, r]));

  db.transaction(() => {
    const insertStmt = db.db.prepare(`
      INSERT INTO seo_issues (
        site_id, rule_id, url, severity, title, description, evidence, status,
        confirmation_count, first_detected_at, last_detected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    const updateStmt = db.db.prepare(`
      UPDATE seo_issues
      SET severity = ?, title = ?, description = ?, evidence = ?, status = ?,
          confirmation_count = ?, last_detected_at = ?, resolved_at = NULL
      WHERE id = ?
    `);

    const resolveStmt = db.db.prepare(`
      UPDATE seo_issues
      SET status = 'RESOLVED', resolved_at = ?
      WHERE id = ?
    `);

    for (const issue of detected) {
      const key = `${issue.ruleId}::${issue.url}`;
      detectedKeys.add(key);
      const prev = existingByKey.get(key);

      if (!prev) {
        insertStmt.run(
          siteId,
          issue.ruleId,
          issue.url,
          issue.severity,
          issue.title,
          issue.description,
          issue.evidence,
          issue.status,
          nowIso,
          nowIso
        );
        if (issue.status === "CONFIRMED") confirmed += 1;
        else opened += 1;
      } else {
        const nextCount = prev.confirmation_count + 1;
        let nextStatus: IssueLifecycle = issue.status;
        if (prev.status === "RESOLVED" || prev.status === "PRODUCTION_VERIFIED") {
          nextStatus = "REOPENED";
          reopened += 1;
        } else if (nextCount >= 2 && prev.status === "OPEN") {
          nextStatus = "CONFIRMED";
          confirmed += 1;
        } else if (prev.status === "REPAIR_PROPOSED" || prev.status === "LOCALLY_FIXED") {
          nextStatus = prev.status;
        }

        updateStmt.run(
          issue.severity,
          issue.title,
          issue.description,
          issue.evidence,
          nextStatus,
          nextCount,
          nowIso,
          prev.id
        );
      }
    }

    for (const row of existingRows) {
      const key = `${row.rule_id}::${row.url}`;
      if (!detectedKeys.has(key) && row.status !== "RESOLVED") {
        resolveStmt.run(nowIso, row.id);
        resolved += 1;
      }
    }
  });

  return { opened, confirmed, resolved, reopened };
}
