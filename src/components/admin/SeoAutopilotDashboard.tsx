"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAdmin } from "@/lib/AdminContext";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  FileText,
  Globe,
  Link2,
  Lock,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Terminal,
} from "lucide-react";

type SectionId =
  | "overview"
  | "search-performance"
  | "indexing"
  | "keywords"
  | "technical-seo"
  | "aeo"
  | "geo"
  | "local-seo"
  | "competitors"
  | "content"
  | "internal-links"
  | "backlinks"
  | "performance"
  | "conversions"
  | "proposals"
  | "deployments"
  | "logs"
  | "settings";

const NAV_GROUPS: { group: string; items: { id: SectionId; label: string; icon: React.ReactNode }[] }[] = [
  {
    group: "Intelligence",
    items: [
      { id: "overview", label: "Overview", icon: <BarChart3 className="w-4 h-4" /> },
      { id: "search-performance", label: "Search Performance", icon: <Search className="w-4 h-4" /> },
      { id: "indexing", label: "Indexing Monitor", icon: <Globe className="w-4 h-4" /> },
      { id: "keywords", label: "Keyword Intelligence", icon: <Sparkles className="w-4 h-4" /> },
      { id: "technical-seo", label: "Technical SEO", icon: <AlertTriangle className="w-4 h-4" /> },
    ],
  },
  {
    group: "AEO, GEO & Local",
    items: [
      { id: "aeo", label: "AEO Monitor", icon: <FileText className="w-4 h-4" /> },
      { id: "geo", label: "GEO & AI Visibility", icon: <Bot className="w-4 h-4" /> },
      { id: "local-seo", label: "Local SEO", icon: <MapPin className="w-4 h-4" /> },
      { id: "competitors", label: "Competitors", icon: <Activity className="w-4 h-4" /> },
    ],
  },
  {
    group: "Optimization & Ops",
    items: [
      { id: "content", label: "Content Opportunities", icon: <FileText className="w-4 h-4" /> },
      { id: "internal-links", label: "Internal Links", icon: <Link2 className="w-4 h-4" /> },
      { id: "backlinks", label: "Backlinks", icon: <Link2 className="w-4 h-4" /> },
      { id: "performance", label: "Website Performance", icon: <Activity className="w-4 h-4" /> },
      { id: "conversions", label: "Conversion Tracking", icon: <CheckCircle2 className="w-4 h-4" /> },
      { id: "proposals", label: "Optimization Proposals", icon: <CheckCircle2 className="w-4 h-4" /> },
      { id: "deployments", label: "Deployment History", icon: <RefreshCw className="w-4 h-4" /> },
      { id: "logs", label: "Automation Logs", icon: <Terminal className="w-4 h-4" /> },
      { id: "settings", label: "Settings", icon: <Settings className="w-4 h-4" /> },
    ],
  },
];

interface ApiPayload {
  status: string;
  latestRunId: string | null;
  generatedAtUtc: string | null;
  summary: {
    pagesCrawled?: number;
    issuesBySeverity?: Record<string, number>;
    integrations?: Record<string, string>;
    mode?: string;
    finishedAtIst?: string;
  } | null;
  aeo: Array<{ question: string; category: string; targetUrl: string; issueType: string; suggestion: string | null }> | null;
  geo: {
    metrics?: { completedObservations: number; brandMentionRate: number | null; citationRate: number | null };
    observations?: Array<{ question: string; provider: string; status: string }>;
  } | null;
  briefs: Array<{ title: string; slug: string; opportunityType: string; status: string }> | null;
  proposals: Array<{ url: string; category: string; priority: string; decision: string; reason: string }> | null;
  aiUsage: {
    provider: string;
    model?: string;
    mode?: string;
    requestsThisCycle: number;
    requestsToday?: number;
    requestsThisMonth?: number;
    maxRequestsPerCycle?: number;
    tokensInThisCycle?: number;
    cacheHits?: number;
    cacheMisses?: number;
    lastAiAnalysisAt?: string | null;
  } | null;
  hybridSuggestions?: Array<{
    targetUrl: string;
    issue: string;
    supportingEvidence: string;
    suggestedImprovement: string;
    confidence: string;
    riskLevel: string;
    source: string;
  }> | null;
  scheduleGroups?: Array<{
    groupName: string;
    label: string;
    frequencyLabel: string;
    intervalHours: number;
    lastSuccessAtIst?: string | null;
    nextDueAtIst?: string | null;
    lastDurationMs?: number | null;
    lastStatus?: string;
    lastError?: string | null;
    missedIntervals?: number;
    paused?: boolean;
  }> | null;
  gitStatus?: {
    autoGitPush: boolean;
    remote: string;
    branch: string;
    windowsNotifications: boolean;
  } | null;
}

export function SeoAutopilotDashboard() {
  const { isAdmin } = useAdmin();
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dateRange, setDateRange] = useState<"7d" | "28d" | "90d" | "custom">("28d");
  const [searchQuery, setSearchQuery] = useState("");
  const [mode, setMode] = useState<"monitor" | "assisted" | "safe_auto">("monitor");
  const [apiToken, setApiToken] = useState("");
  const [data, setData] = useState<ApiPayload | null>(null);
  const [apiStatusMsg, setApiStatusMsg] = useState<string>("Enter admin API secret to load synchronized engine reports.");
  const [loading, setLoading] = useState(false);
  const [emergencyStopped, setEmergencyStopped] = useState(false);

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-[#f8fafc] pt-28 pb-20 px-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-zinc-200 rounded-2xl p-8 text-center shadow-sm">
          <Lock className="w-10 h-10 text-zinc-700 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-zinc-950 mb-2">Private Admin Area</h1>
          <p className="text-sm text-zinc-600 mb-6">
            TNWebz SEO Autopilot is restricted to authenticated administrators. Unlock admin mode using the navbar logo control first.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800"
          >
            Return to Homepage
          </Link>
        </div>
      </main>
    );
  }

  const fetchDashboard = async () => {
    if (!apiToken.trim()) {
      setApiStatusMsg("Provide the server AUTOPILOT_ADMIN_SECRET / REVALIDATE_SECRET token to authenticate.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/seo", {
        headers: { Authorization: `Bearer ${apiToken.trim()}` },
      });
      const json = (await res.json()) as ApiPayload & { error?: string };
      if (!res.ok) {
        setApiStatusMsg(json.error || `Request failed (${res.status})`);
      } else {
        setData(json);
        setApiStatusMsg(`Synchronized run: ${json.latestRunId ?? "None"}`);
      }
    } catch (err) {
      setApiStatusMsg(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  const queueCommand = async (commandType: string) => {
    if (!apiToken.trim()) {
      setApiStatusMsg("Provide the admin API token before queuing commands.");
      return;
    }
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiToken.trim()}`,
        },
        body: JSON.stringify({ commandType }),
      });
      const json = (await res.json()) as { commandId?: string; status?: string; error?: string };
      if (!res.ok) {
        setApiStatusMsg(json.error || `Command failed (${res.status})`);
      } else {
        if (commandType === "EMERGENCY_STOP") setEmergencyStopped(true);
        if (commandType === "RESUME_AUTOPILOT") setEmergencyStopped(false);
        setApiStatusMsg(`Command ${commandType} -> ${json.status} (${json.commandId})`);
      }
    } catch (err) {
      setApiStatusMsg(err instanceof Error ? err.message : "Failed to queue command");
    }
  };

  const sev = data?.summary?.issuesBySeverity ?? {};
  const totalIssues =
    (sev.CRITICAL ?? 0) + (sev.HIGH ?? 0) + (sev.MEDIUM ?? 0) + (sev.LOW ?? 0);

  return (
    <main className="min-h-screen bg-[#f8fafc] pt-24 pb-16 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <aside
          className={`${
            sidebarCollapsed ? "lg:w-16" : "lg:w-64"
          } shrink-0 bg-white border border-zinc-200 rounded-2xl p-4 h-fit`}
        >
          <div className="flex items-center justify-between mb-4">
            {!sidebarCollapsed && (
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                SEO Autopilot
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="text-xs px-2 py-1 rounded border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
            >
              {sidebarCollapsed ? ">>" : "<<"}
            </button>
          </div>
          <nav className="space-y-4" aria-label="SEO Autopilot Sections">
            {NAV_GROUPS.map((g) => (
              <div key={g.group}>
                {!sidebarCollapsed && (
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5 px-2">
                    {g.group}
                  </p>
                )}
                <ul className="space-y-1">
                  {g.items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setActiveSection(item.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition ${
                          activeSection === item.id
                            ? "bg-zinc-950 text-white font-medium"
                            : "text-zinc-700 hover:bg-zinc-100"
                        }`}
                      >
                        {item.icon}
                        {!sidebarCollapsed && <span>{item.label}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Main Workspace */}
        <section className="flex-1 space-y-6">
          {/* Header & Auth Sync Bar */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-zinc-950">TNWebz SEO Autopilot</h1>
                <p className="text-sm text-zinc-600">{apiStatusMsg}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Reporting Date Range"
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
                  className="px-3 py-2 text-sm border border-zinc-200 rounded-lg bg-white text-zinc-900"
                >
                  <option value="7d">Last 7 days</option>
                  <option value="28d">Last 28 days</option>
                  <option value="90d">Last 90 days</option>
                  <option value="custom">Custom range</option>
                </select>
                <button
                  type="button"
                  onClick={() => queueCommand("EMERGENCY_STOP")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Emergency Stop
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-100">
              <input
                type="password"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder="Server API Secret (AUTOPILOT_ADMIN_SECRET)"
                className="flex-1 min-w-[240px] px-3 py-2 text-sm border border-zinc-200 rounded-lg"
              />
              <button
                type="button"
                onClick={fetchDashboard}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                Load Engine Data
              </button>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter URLs or findings..."
                className="px-3 py-2 text-sm border border-zinc-200 rounded-lg"
              />
            </div>

            {emergencyStopped && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
                Emergency Stop queued. Scheduled automation and deployments are halted until resumed.
              </div>
            )}
          </div>

          {/* Overview Cards */}
          {activeSection === "overview" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <MetricCard label="Pages Crawled" value={data?.summary?.pagesCrawled ?? "UNCONFIGURED"} />
              <MetricCard label="Technical Issues" value={data ? totalIssues : "UNCONFIGURED"} />
              <MetricCard label="Critical Errors" value={data ? (sev.CRITICAL ?? 0) : "UNCONFIGURED"} />
              <MetricCard label="Organic Clicks (GSC)" value="UNCONFIGURED" sub="Connect GSC Service Account" />
              <MetricCard label="Organic Impressions" value="UNCONFIGURED" sub="Baseline: 150 (historical)" />
              <MetricCard
                label="AI Brand Mention Rate"
                value={
                  data?.geo?.metrics?.brandMentionRate !== null &&
                  data?.geo?.metrics?.brandMentionRate !== undefined
                    ? `${Math.round(data.geo.metrics.brandMentionRate * 100)}%`
                    : "INSUFFICIENT DATA"
                }
              />
              <MetricCard label="Pending Proposals" value={data?.proposals?.length ?? 0} />
              <MetricCard label="Last Run (IST)" value={data?.summary?.finishedAtIst ?? "Not synced"} />
              <MetricCard
                label="Hybrid AI Mode"
                value={data?.aiUsage?.mode ?? "RULE_BASED"}
                sub={`Model: ${data?.aiUsage?.model ?? "gemini-2.5-flash"}`}
              />
              <MetricCard
                label="AI Requests (Cycle / Month)"
                value={
                  data?.aiUsage
                    ? `${data.aiUsage.requestsThisCycle}/${data.aiUsage.maxRequestsPerCycle ?? 10} (M: ${data.aiUsage.requestsThisMonth ?? 0}/100)`
                    : "0/10"
                }
                sub={`Cache hits: ${data?.aiUsage?.cacheHits ?? 0}`}
              />
              <MetricCard
                label="AI Tokens (Cycle)"
                value={data?.aiUsage?.tokensInThisCycle ?? 0}
                sub="Budget: 15,000 in / 1,500 out"
              />
              <MetricCard
                label="Last AI Analysis"
                value={data?.aiUsage?.lastAiAnalysisAt ?? "Not run"}
              />
              <MetricCard
                label="Auto Git Push"
                value={data?.gitStatus?.autoGitPush ? "ENABLED" : "DISABLED"}
                sub={`Target: ${data?.gitStatus?.remote ?? "origin"}/${data?.gitStatus?.branch ?? "main"}`}
              />
            </div>
          )}

          {activeSection === "overview" && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-zinc-950">Hybrid Scheduling Overview</h2>
                <span className="text-xs text-zinc-500">Asia/Kolkata (IST)</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                      <th className="py-2 pr-4">Task Group</th>
                      <th className="py-2 pr-4">Frequency</th>
                      <th className="py-2 pr-4">Last Success</th>
                      <th className="py-2 pr-4">Next Due</th>
                      <th className="py-2 pr-4">Duration</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {(data?.scheduleGroups ?? [
                      { groupName: "technical_monitoring", label: "Technical Monitoring", frequencyLabel: "Every 24 hours", intervalHours: 24 },
                      { groupName: "search_intelligence", label: "Search Intelligence", frequencyLabel: "Every 48 hours", intervalHours: 48 },
                      { groupName: "hybrid_ai_optimization", label: "Hybrid AI Optimization", frequencyLabel: "Every 72 hours", intervalHours: 72 },
                      { groupName: "comprehensive_audit", label: "Comprehensive Audit", frequencyLabel: "Every 7 days", intervalHours: 168 },
                      { groupName: "competitive_intelligence", label: "Competitive Intelligence", frequencyLabel: "Every 14 days", intervalHours: 336 },
                      { groupName: "strategic_evaluation", label: "Strategic Evaluation", frequencyLabel: "Every 28 days", intervalHours: 672 },
                    ]).map((g) => (
                      <tr key={g.groupName}>
                        <td className="py-2.5 pr-4 font-medium text-zinc-950">{g.label}</td>
                        <td className="py-2.5 pr-4 text-zinc-600">{g.frequencyLabel}</td>
                        <td className="py-2.5 pr-4 text-zinc-600">{g.lastSuccessAtIst ?? "Pending"}</td>
                        <td className="py-2.5 pr-4 text-zinc-600">{g.nextDueAtIst ?? "On activation"}</td>
                        <td className="py-2.5 pr-4 text-zinc-600">{g.lastDurationMs ? `${g.lastDurationMs}ms` : "—"}</td>
                        <td className="py-2.5 pr-4">
                          <span className="px-2 py-0.5 rounded text-xs bg-zinc-100 text-zinc-800">
                            {g.paused ? "PAUSED" : g.lastStatus ?? "PENDING"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <button
                            type="button"
                            onClick={() => queueCommand(g.paused ? "RESUME_GROUP" : "PAUSE_GROUP")}
                            className="text-xs px-2.5 py-1 rounded border border-zinc-200 hover:bg-zinc-50 text-zinc-800"
                          >
                            {g.paused ? "Resume" : "Pause"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Control Panel & Section Views */}
          {activeSection === "settings" && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-zinc-950">Automation Permission Mode</h2>
              <div className="flex flex-wrap gap-3">
                {(["monitor", "assisted", "safe_auto"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`px-4 py-2 rounded-lg text-sm border ${
                      mode === m
                        ? "bg-zinc-950 text-white border-zinc-950"
                        : "bg-white text-zinc-700 border-zinc-200"
                    }`}
                  >
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => queueCommand("RUN_FULL_CYCLE")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm"
                >
                  <Play className="w-4 h-4" /> Queue Full Cycle
                </button>
                <button
                  type="button"
                  onClick={() => queueCommand("PAUSE_AUTOPILOT")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 text-zinc-800 text-sm"
                >
                  <Pause className="w-4 h-4" /> Pause Automation
                </button>
                <button
                  type="button"
                  onClick={() => queueCommand("RESUME_AUTOPILOT")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 text-zinc-800 text-sm"
                >
                  <Play className="w-4 h-4" /> Resume Automation
                </button>
              </div>
            </div>
          )}

          {activeSection === "proposals" && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-semibold text-zinc-950">Optimization Proposals</h2>
              {!data?.proposals?.length ? (
                <p className="text-sm text-zinc-600">No proposals loaded yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {data.proposals
                    .filter((p) => !searchQuery || p.url.includes(searchQuery) || p.reason.includes(searchQuery))
                    .slice(0, 25)
                    .map((p, idx) => (
                      <div key={idx} className="py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 mr-2">
                            {p.priority}
                          </span>
                          <span className="text-sm font-medium text-zinc-950">{p.url}</span>
                          <p className="text-xs text-zinc-600 mt-1">{p.reason}</p>
                        </div>
                        <span className="text-xs text-zinc-500">{p.decision}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {activeSection !== "overview" &&
            activeSection !== "settings" &&
            activeSection !== "proposals" && (
              <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
                <h2 className="text-lg font-semibold text-zinc-950 capitalize">
                  {activeSection.replace("-", " ")}
                </h2>
                <p className="text-sm text-zinc-600">
                  {data
                    ? `Showing synchronized state for run ${data.latestRunId ?? "N/A"}. Unconfigured external APIs display UNCONFIGURED rather than fabricated values.`
                    : "Load engine data using the bar above to inspect synchronized metrics."}
                </p>
                {activeSection === "aeo" && data?.aeo && (
                  <pre className="text-xs bg-zinc-50 p-4 rounded-xl overflow-x-auto border border-zinc-200">
                    {JSON.stringify(data.aeo, null, 2)}
                  </pre>
                )}
                {activeSection === "geo" && data?.geo && (
                  <pre className="text-xs bg-zinc-50 p-4 rounded-xl overflow-x-auto border border-zinc-200">
                    {JSON.stringify(data.geo, null, 2)}
                  </pre>
                )}
                {activeSection === "content" && data?.briefs && (
                  <pre className="text-xs bg-zinc-50 p-4 rounded-xl overflow-x-auto border border-zinc-200">
                    {JSON.stringify(data.briefs, null, 2)}
                  </pre>
                )}
              </div>
            )}
        </section>
      </div>
    </main>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-white border border-zinc-200 rounded-2xl p-5">
      <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-zinc-950 mt-1">{value}</p>
      {sub && <p className="text-xs text-zinc-500 mt-1">{sub}</p>}
    </div>
  );
}
