import fs from "node:fs";
import path from "node:path";
import type { IntelligenceBundle } from "../core/intelligence-runner.ts";
import type { CrawledPage, DetectedIssue } from "../types.ts";

export function writeHtmlSummaryReport(
  outDir: string,
  runId: string,
  siteUrl: string,
  pages: CrawledPage[],
  issues: DetectedIssue[],
  intelligence?: IntelligenceBundle
): string {
  const htmlPath = path.join(outDir, "report.html");
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>TNWebz SEO Autopilot Report — ${esc(runId)}</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; color: #09090b; }
    h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; margin: 1.5rem 0; }
    .card { border: 1px solid #e4e4e7; border-radius: 8px; padding: 1rem; background: #fafafa; }
    .val { font-size: 1.5rem; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-top: 1rem; font-size: 0.875rem; }
    th, td { border: 1px solid #e4e4e7; padding: 0.5rem; text-align: left; }
    th { background: #f4f4f5; }
  </style>
</head>
<body>
  <h1>TNWebz SEO Autopilot Report</h1>
  <p>Run: <code>${esc(runId)}</code> | Target: ${esc(siteUrl)} | Generated: ${new Date().toISOString()}</p>
  <div class="grid">
    <div class="card"><div>Pages Crawled</div><div class="val">${pages.length}</div></div>
    <div class="card"><div>Technical Issues</div><div class="val">${issues.length}</div></div>
    <div class="card"><div>Locations Audited</div><div class="val">${intelligence?.locations.length ?? 0}</div></div>
    <div class="card"><div>Draft Article Briefs</div><div class="val">${intelligence?.articleBriefs.length ?? 0}</div></div>
  </div>
  <h2>Top Technical Findings</h2>
  <table>
    <thead><tr><th>Severity</th><th>Rule</th><th>URL</th><th>Title</th></tr></thead>
    <tbody>
      ${issues
        .slice(0, 25)
        .map(
          (i) =>
            `<tr><td>${esc(i.severity)}</td><td>${esc(i.ruleId)}</td><td>${esc(i.url)}</td><td>${esc(i.title)}</td></tr>`
        )
        .join("\n      ")}
    </tbody>
  </table>
</body>
</html>
`;
  fs.writeFileSync(htmlPath, html, "utf8");
  return htmlPath;
}
