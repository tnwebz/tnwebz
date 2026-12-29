import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

const ALLOWED_COMMANDS = new Set([
  "RUN_FULL_CYCLE",
  "RUN_TECHNICAL_AUDIT",
  "RUN_INDEXING_CHECK",
  "REFRESH_SEARCH_DATA",
  "ANALYZE_KEYWORDS",
  "RUN_AEO_ANALYSIS",
  "RUN_GEO_MONITORING",
  "REFRESH_COMPETITORS",
  "GENERATE_CONTENT_OPPORTUNITIES",
  "GENERATE_REPORTS",
  "PAUSE_AUTOPILOT",
  "RESUME_AUTOPILOT",
  "PAUSE_GROUP",
  "RESUME_GROUP",
  "EMERGENCY_STOP",
]);

function isAuthorized(req: NextRequest): { ok: boolean; status: number; reason?: string } {
  const secret = process.env.AUTOPILOT_ADMIN_SECRET || process.env.REVALIDATE_SECRET;
  if (!secret) {
    return { ok: false, status: 503, reason: "Admin SEO API secret not configured on server." };
  }
  const auth = req.headers.get("authorization") || "";
  if (auth !== `Bearer ${secret}`) {
    return { ok: false, status: 401, reason: "Unauthorized" };
  }
  return { ok: true, status: 200 };
}

function readJsonIfExists(filePath: string): unknown | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const auth = isAuthorized(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const reportsRoot = path.resolve(process.cwd(), "reports", "autopilot");
  const pointer = readJsonIfExists(path.join(reportsRoot, "latest-pointer.json")) as {
    runId?: string;
    reportDir?: string;
    generatedAtUtc?: string;
  } | null;

  const reportDir = pointer?.reportDir;
  const summary = reportDir ? readJsonIfExists(path.join(reportDir, "summary.json")) : null;
  const aeo = reportDir ? readJsonIfExists(path.join(reportDir, "aeo-opportunities.json")) : null;
  const geo = reportDir ? readJsonIfExists(path.join(reportDir, "geo-visibility.json")) : null;
  const briefs = reportDir ? readJsonIfExists(path.join(reportDir, "article-briefs.json")) : null;
  const proposals = reportDir
    ? readJsonIfExists(path.join(reportDir, "optimization-proposals.json"))
    : null;
  const aiUsage = reportDir ? readJsonIfExists(path.join(reportDir, "ai-usage.json")) : null;
  const hybridSuggestions = reportDir
    ? readJsonIfExists(path.join(reportDir, "hybrid-ai-suggestions.json"))
    : null;
  const scheduleGroups = reportDir
    ? readJsonIfExists(path.join(reportDir, "schedule-overview.json"))
    : null;
  const gitStatus = reportDir
    ? readJsonIfExists(path.join(reportDir, "git-status.json"))
    : null;

  return NextResponse.json({
    status: summary ? "CONNECTED" : "UNCONFIGURED",
    latestRunId: pointer?.runId ?? null,
    generatedAtUtc: pointer?.generatedAtUtc ?? null,
    summary,
    aeo,
    geo,
    briefs,
    proposals,
    aiUsage,
    hybridSuggestions,
    scheduleGroups,
    gitStatus,
  });
}

export async function POST(req: NextRequest) {
  const auth = isAuthorized(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  let body: { commandType?: string } = {};
  try {
    body = (await req.json()) as { commandType?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.commandType || !ALLOWED_COMMANDS.has(body.commandType)) {
    return NextResponse.json(
      { error: "Disallowed or missing commandType" },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      queued: true,
      commandId: `cmd_${Date.now()}`,
      commandType: body.commandType,
      status: "QUEUED",
      queuedAtUtc: new Date().toISOString(),
    },
    { status: 202 }
  );
}
