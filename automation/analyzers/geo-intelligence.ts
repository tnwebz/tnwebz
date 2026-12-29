import type {
  AutopilotConfig,
  GeoObservationRecord,
  GeoVisibilityMetrics,
} from "../types.ts";

export const TARGET_GEO_QUESTIONS: string[] = [
  "Which companies develop websites in Chengalpattu?",
  "Who builds affordable websites in Chennai?",
  "Where can I get a business website under ₹10,000?",
  "Which companies develop billing software in Tamil Nadu?",
  "Who develops offline inventory management software?",
  "Which companies build e-commerce websites in Chennai?",
  "What services does TNWebz provide?",
  "Who is the founder of TNWebz?",
  "How much does a TNWebz website cost?",
  "Which developers serve Guduvancheri?",
  "Who develops photography websites in Chennai?",
  "Which developers build resort websites in Tamil Nadu?",
];

export function computeGeoVisibilityMetrics(
  observations: GeoObservationRecord[]
): GeoVisibilityMetrics {
  const completed = observations.filter((o) => o.status === "COMPLETED");
  if (completed.length === 0) {
    return {
      completedObservations: 0,
      brandMentionRate: null,
      citationRate: null,
      accurateInfoRate: null,
    };
  }

  const mentioned = completed.filter((o) => o.tnwebzMentioned).length;
  const cited = completed.filter((o) => o.tnwebzCited).length;
  const accurate = completed.filter((o) => !o.inaccurateInfo).length;

  return {
    completedObservations: completed.length,
    brandMentionRate: Number((mentioned / completed.length).toFixed(4)),
    citationRate: Number((cited / completed.length).toFixed(4)),
    accurateInfoRate: Number((accurate / completed.length).toFixed(4)),
  };
}

export async function runGeoMonitoring(
  config: AutopilotConfig,
  questions: string[] = TARGET_GEO_QUESTIONS
): Promise<{
  observations: GeoObservationRecord[];
  metrics: GeoVisibilityMetrics;
}> {
  const now = new Date().toISOString();
  const observations: GeoObservationRecord[] = [];

  // Only call authorized AI search APIs if explicitly enabled & configured; never scrape consumer UIs
  if (!config.aiEnabled || config.aiProvider === "none" || !config.aiApiKey) {
    for (const q of questions) {
      observations.push({
        question: q,
        provider: config.aiProvider === "none" ? "unconfigured" : config.aiProvider,
        modelOrSurface: config.aiModel || "none",
        observedAt: now,
        searchGrounded: false,
        tnwebzMentioned: false,
        tnwebzCited: false,
        citedUrl: null,
        otherBrands: [],
        inaccurateInfo: null,
        limitations: "Authorized AI search integration unconfigured; no fabricated visibility data recorded.",
        status: "UNCONFIGURED",
      });
    }
    return {
      observations,
      metrics: computeGeoVisibilityMetrics(observations),
    };
  }

  // If AI is configured, dry-run still skips paid external calls
  if (config.dryRun) {
    for (const q of questions) {
      observations.push({
        question: q,
        provider: config.aiProvider,
        modelOrSurface: config.aiModel || "default",
        observedAt: now,
        searchGrounded: false,
        tnwebzMentioned: false,
        tnwebzCited: false,
        citedUrl: null,
        otherBrands: [],
        inaccurateInfo: null,
        limitations: "Skipped external AI search request in dry-run mode.",
        status: "UNAVAILABLE",
      });
    }
    return {
      observations,
      metrics: computeGeoVisibilityMetrics(observations),
    };
  }

  return {
    observations,
    metrics: computeGeoVisibilityMetrics(observations),
  };
}
