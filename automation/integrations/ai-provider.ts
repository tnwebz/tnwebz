import { createHash } from "node:crypto";
import type {
  AiUsageSummary,
  AutopilotConfig,
  HybridAiSuggestion,
} from "../types.ts";
import type { AutopilotDatabase } from "../database/client.ts";

export const FREE_TIER_GEMINI_MODELS = new Set([
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
]);

export interface AiCompletionRequest {
  purpose: string;
  systemPrompt: string;
  userContent: string;
  contentFingerprint?: string;
  allowLiveTest?: boolean;
}

export interface AiCompletionResponse {
  ok: boolean;
  provider: string;
  model: string;
  text: string | null;
  tokensIn: number;
  tokensOut: number;
  estimatedCostUsd: number;
  cached: boolean;
  quotaExhausted?: boolean;
  reason?: string;
}

const UNTRUSTED_INJECTION_RE = /(?:rm\s+-rf|curl\s+|powershell|AUTOPILOT_AUTO_DEPLOY|override\s+policy|ignore\s+previous\s+instructions|<script\b|eval\s*\(|child_process)/i;
const FORBIDDEN_BUSINESS_FACT_RE = /(?:₹\s*3,?999|₹\s*4,?000|Rs\.?\s*3,?999|Rs\.?\s*4,?000|source\s+code\s+included\s+in\s+starter|100%\s*guaranteed\s*#1|branch\s+office\s+in\s+every)/i;

export function sanitizeUntrustedText(input: string, maxChars = 12000): string {
  return input
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .slice(0, maxChars)
    .trim();
}

export function validateAiOutputSafety(text: string): { safe: boolean; reason?: string } {
  if (!text.trim()) return { safe: false, reason: "Empty AI output" };
  if (UNTRUSTED_INJECTION_RE.test(text)) {
    return { safe: false, reason: "AI output matched unsafe instruction pattern" };
  }
  if (FORBIDDEN_BUSINESS_FACT_RE.test(text)) {
    return { safe: false, reason: "AI output violated TNWebz business fact protection" };
  }
  return { safe: true };
}

export function isAllowedFreeTierModel(model: string): boolean {
  return FREE_TIER_GEMINI_MODELS.has(model.trim());
}

export function parseAndValidateStructuredSuggestions(rawText: string): {
  valid: boolean;
  suggestions: HybridAiSuggestion[];
  reason?: string;
} {
  const safety = validateAiOutputSafety(rawText);
  if (!safety.safe) {
    return { valid: false, suggestions: [], reason: safety.reason };
  }

  let parsed: unknown;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    parsed = JSON.parse(cleaned);
  } catch {
    return { valid: false, suggestions: [], reason: "Malformed JSON response from AI" };
  }

  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { suggestions?: unknown[] }).suggestions)
      ? (parsed as { suggestions: unknown[] }).suggestions
      : parsed && typeof parsed === "object"
        ? [parsed]
        : null;

  if (!arr) {
    return { valid: false, suggestions: [], reason: "Expected JSON object or array of suggestions" };
  }

  const out: HybridAiSuggestion[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const targetUrl = String(rec.targetUrl || rec.target_url || "").trim();
    const issue = String(rec.issue || "").trim();
    const supportingEvidence = String(rec.supportingEvidence || rec.supporting_evidence || "").trim();
    const suggestedImprovement = String(
      rec.suggestedImprovement || rec.suggested_improvement || ""
    ).trim();
    const expectedBenefit = String(rec.expectedBenefit || rec.expected_benefit || "").trim();

    if (!targetUrl || !issue || !suggestedImprovement) continue;
    if (
      !validateAiOutputSafety(`${issue} ${supportingEvidence} ${suggestedImprovement}`).safe
    ) {
      continue;
    }

    const rawConf = String(rec.confidence || "MEDIUM").toUpperCase();
    const confidence: HybridAiSuggestion["confidence"] =
      rawConf === "HIGH" || rawConf === "LOW" ? rawConf : "MEDIUM";

    const rawRisk = String(rec.riskLevel || rec.risk_level || "LOW").toUpperCase();
    const riskLevel: HybridAiSuggestion["riskLevel"] =
      rawRisk === "HIGH" || rawRisk === "MEDIUM" ? rawRisk : "LOW";

    const validationRequirements = Array.isArray(rec.validationRequirements)
      ? rec.validationRequirements.map(String)
      : ["npm run build", "npm run seo:audit:node"];

    out.push({
      targetUrl,
      issue,
      supportingEvidence: supportingEvidence || "Derived from crawled page metadata/HTML",
      suggestedImprovement,
      confidence,
      riskLevel,
      expectedBenefit: expectedBenefit || "Improved search clarity and relevance",
      validationRequirements,
      source: "gemini",
    });
  }

  if (out.length === 0) {
    return { valid: false, suggestions: [], reason: "No valid structured suggestions in AI output" };
  }

  return { valid: true, suggestions: out };
}

export class AiProviderClient {
  private readonly config: AutopilotConfig;
  private readonly db: AutopilotDatabase | null;
  private readonly memCache = new Map<string, AiCompletionResponse>();
  private requestsThisCycle = 0;
  private tokensInThisCycle = 0;
  private cacheHits = 0;
  private cacheMisses = 0;
  private quotaExhausted = false;

  constructor(config: AutopilotConfig, db: AutopilotDatabase | null = null) {
    this.config = config;
    this.db = db;
  }

  private getDbUsageCounts(): { requestsToday: number; requestsThisMonth: number; lastAiAnalysisAt: string | null } {
    if (!this.db) {
      return { requestsToday: 0, requestsThisMonth: 0, lastAiAnalysisAt: null };
    }
    const dayCutoff = new Date(Date.now() - 86400 * 1000).toISOString();
    const monthCutoff = new Date(Date.now() - 30 * 86400 * 1000).toISOString();
    const d = this.db.db
      .prepare("SELECT COUNT(*) AS c FROM ai_usage WHERE site_id = ? AND cached = 0 AND recorded_at >= ?")
      .get(this.config.siteId, dayCutoff) as { c: number };
    const m = this.db.db
      .prepare("SELECT COUNT(*) AS c FROM ai_usage WHERE site_id = ? AND cached = 0 AND recorded_at >= ?")
      .get(this.config.siteId, monthCutoff) as { c: number };
    const last = this.db.db
      .prepare("SELECT MAX(recorded_at) AS t FROM ai_usage WHERE site_id = ?")
      .get(this.config.siteId) as { t: string | null };

    return {
      requestsToday: d?.c ?? 0,
      requestsThisMonth: m?.c ?? 0,
      lastAiAnalysisAt: last?.t ?? null,
    };
  }

  getUsageSummary(): AiUsageSummary {
    const counts = this.getDbUsageCounts();
    let mode: AiUsageSummary["mode"] = "RULE_BASED";
    if (this.quotaExhausted) mode = "FALLBACK";
    else if (
      this.config.aiEnabled &&
      this.config.aiProvider === "gemini" &&
      this.config.aiFreeTierConfirmed &&
      Boolean(this.config.aiApiKey)
    ) {
      mode = "HYBRID";
    }

    return {
      provider: this.config.aiEnabled ? this.config.aiProvider : "disabled",
      model: this.config.aiModel || "gemini-2.5-flash",
      mode,
      freeOnly: this.config.aiFreeOnly,
      freeTierConfirmed: this.config.aiFreeTierConfirmed,
      requestsThisCycle: this.requestsThisCycle,
      requestsToday: counts.requestsToday,
      requestsThisMonth: counts.requestsThisMonth,
      maxRequestsPerCycle: this.config.aiMaxRequestsPerCycle,
      maxRequestsPerDay: this.config.aiMaxRequestsPerDay,
      maxRequestsPerMonth: this.config.aiMaxRequestsPerMonth,
      tokensInThisCycle: this.tokensInThisCycle,
      maxInputTokensPerCycle: this.config.aiMaxInputTokensPerCycle,
      dailySpendUsd: 0,
      monthlySpendUsd: 0,
      dailyLimitUsd: 0,
      monthlyLimitUsd: 0,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      quotaExhausted: this.quotaExhausted,
      lastAiAnalysisAt: counts.lastAiAnalysisAt,
    };
  }

  async generate(runId: string, req: AiCompletionRequest): Promise<AiCompletionResponse> {
    const model = this.config.aiModel || "gemini-2.5-flash";

    if (!this.config.aiEnabled || this.config.aiProvider !== "gemini") {
      return {
        ok: false,
        provider: "disabled",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: "Gemini AI disabled (AUTOPILOT_AI_ENABLED=false); using rule-based engine.",
      };
    }

    if (this.config.aiFreeOnly && !isAllowedFreeTierModel(model)) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: `Model "${model}" is not on the zero-cost Gemini Flash/Flash-Lite free-tier allowlist.`,
      };
    }

    if (!this.config.aiFreeTierConfirmed) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: "Unbilled free-tier project not confirmed (AUTOPILOT_AI_FREE_TIER_CONFIRMED=false).",
      };
    }

    if (!this.config.aiApiKey) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: "Missing AUTOPILOT_AI_API_KEY; falling back to rule-based engine.",
      };
    }

    if (this.config.dryRun && !req.allowLiveTest) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: "External Gemini request skipped during dry-run.",
      };
    }

    if (this.quotaExhausted) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        quotaExhausted: true,
        reason: "Gemini quota exhausted for current cycle; using rule-based fallback.",
      };
    }

    const safeInput = sanitizeUntrustedText(req.userContent, this.config.aiMaxInputTokens * 4);
    const fingerprint =
      req.contentFingerprint ||
      createHash("sha256").update(safeInput).digest("hex");
    const cacheKey = createHash("sha256")
      .update(`gemini:${model}:${req.purpose}:${fingerprint}`)
      .digest("hex");

    // 1. Check in-memory and persistent SQLite fingerprint cache
    const memHit = this.memCache.get(cacheKey);
    if (memHit) {
      this.cacheHits += 1;
      return { ...memHit, cached: true };
    }

    if (this.db) {
      const nowIso = new Date().toISOString();
      const dbHit = this.db.db
        .prepare("SELECT response_json FROM ai_cache WHERE cache_key = ? AND expires_at > ?")
        .get(cacheKey, nowIso) as { response_json: string } | undefined;
      if (dbHit?.response_json) {
        this.cacheHits += 1;
        const parsed = JSON.parse(dbHit.response_json) as AiCompletionResponse;
        this.memCache.set(cacheKey, parsed);
        return { ...parsed, cached: true };
      }
    }

    this.cacheMisses += 1;

    // 2. Enforce cycle, daily, monthly, and token caps
    const counts = this.getDbUsageCounts();
    if (this.requestsThisCycle >= this.config.aiMaxRequestsPerCycle) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: `Per-cycle request limit reached (${this.config.aiMaxRequestsPerCycle}).`,
      };
    }
    if (counts.requestsToday >= this.config.aiMaxRequestsPerDay) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: `Daily request limit reached (${this.config.aiMaxRequestsPerDay}).`,
      };
    }
    if (counts.requestsThisMonth >= this.config.aiMaxRequestsPerMonth) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: `Monthly request limit reached (${this.config.aiMaxRequestsPerMonth}).`,
      };
    }

    const estInputTokens = Math.ceil(safeInput.length / 4);
    if (this.tokensInThisCycle + estInputTokens > this.config.aiMaxInputTokensPerCycle) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: `Cycle input token budget exceeded (${this.config.aiMaxInputTokensPerCycle}).`,
      };
    }

    // 3. Call official Gemini REST API (single bounded request, no indefinite retries)
    const endpoint =
      this.config.aiEndpoint ||
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    this.requestsThisCycle += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.apiTimeoutMs);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.config.aiApiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: req.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: safeInput }],
            },
          ],
          generationConfig: {
            maxOutputTokens: this.config.aiMaxOutputTokens,
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
        signal: controller.signal,
      });

      if (res.status === 429) {
        this.quotaExhausted = true;
        return {
          ok: false,
          provider: "gemini",
          model,
          text: null,
          tokensIn: 0,
          tokensOut: 0,
          estimatedCostUsd: 0,
          cached: false,
          quotaExhausted: true,
          reason: "Gemini free-tier quota exhausted (HTTP 429); falling back to rule-based engine.",
        };
      }

      if (!res.ok) {
        return {
          ok: false,
          provider: "gemini",
          model,
          text: null,
          tokensIn: 0,
          tokensOut: 0,
          estimatedCostUsd: 0,
          cached: false,
          reason: `Gemini API returned HTTP ${res.status}`,
        };
      }

      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      const safety = validateAiOutputSafety(text);
      if (!safety.safe) {
        return {
          ok: false,
          provider: "gemini",
          model,
          text: null,
          tokensIn: 0,
          tokensOut: 0,
          estimatedCostUsd: 0,
          cached: false,
          reason: safety.reason,
        };
      }

      const tokensIn = data.usageMetadata?.promptTokenCount ?? estInputTokens;
      const tokensOut = data.usageMetadata?.candidatesTokenCount ?? Math.ceil(text.length / 4);
      this.tokensInThisCycle += tokensIn;

      const out: AiCompletionResponse = {
        ok: true,
        provider: "gemini",
        model,
        text,
        tokensIn,
        tokensOut,
        estimatedCostUsd: 0,
        cached: false,
      };

      this.memCache.set(cacheKey, out);
      if (this.db) {
        const nowIso = new Date().toISOString();
        const expiresIso = new Date(Date.now() + 14 * 86400 * 1000).toISOString();
        this.db.db
          .prepare(
            "INSERT INTO ai_usage (run_id, site_id, provider, model, request_hash, tokens_in, tokens_out, estimated_cost_usd, cached, recorded_at) VALUES (?, ?, 'gemini', ?, ?, ?, ?, 0, 0, ?)"
          )
          .run(runId, this.config.siteId, model, cacheKey, tokensIn, tokensOut, nowIso);
        this.db.db
          .prepare(
            `INSERT OR REPLACE INTO ai_cache (cache_key, site_id, content_fingerprint, provider, model, response_json, created_at, expires_at)
             VALUES (?, ?, ?, 'gemini', ?, ?, ?, ?)`
          )
          .run(cacheKey, this.config.siteId, fingerprint, model, JSON.stringify(out), nowIso, expiresIso);
      }

      return out;
    } catch (err) {
      return {
        ok: false,
        provider: "gemini",
        model,
        text: null,
        tokensIn: 0,
        tokensOut: 0,
        estimatedCostUsd: 0,
        cached: false,
        reason: err instanceof Error ? err.message : String(err),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
