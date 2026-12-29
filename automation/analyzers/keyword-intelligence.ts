import type {
  CannibalizationFinding,
  CrawledPage,
  KeywordOpportunity,
  KeywordOpportunityCategory,
} from "../types.ts";

export interface QueryObservation {
  query: string;
  page: string | null;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  prevPosition?: number | null;
  prevCtr?: number | null;
  prevImpressions?: number | null;
}

const KNOWN_LOCATIONS = [
  "chengalpattu",
  "chennai",
  "guduvancheri",
  "maraimalai nagar",
  "singaperumal koil",
  "tambaram",
  "urapakkam",
  "vandalur",
  "omr",
  "siruseri",
  "kelambakkam",
  "kanchipuram",
  "sriperumbudur",
  "mahabalipuram",
  "chromepet",
  "pallavaram",
  "avadi",
  "guindy",
  "tamil nadu",
];

const COMMERCIAL_TERMS = [
  "website",
  "web development",
  "web design",
  "app",
  "mobile",
  "software",
  "billing",
  "inventory",
  "ecommerce",
  "e-commerce",
  "cost",
  "price",
  "company",
  "developer",
  "redesign",
  "maintenance",
];

/**
 * Expected CTR curve benchmark (internal prioritization heuristic, not a Google guarantee).
 */
function expectedCtrForPosition(position: number): number {
  if (position <= 1.5) return 0.28;
  if (position <= 3) return 0.14;
  if (position <= 5) return 0.07;
  if (position <= 10) return 0.03;
  if (position <= 20) return 0.012;
  return 0.005;
}

export function detectGeographicKeyword(query: string): { isGeo: boolean; location: string | null } {
  const q = query.toLowerCase();
  for (const loc of KNOWN_LOCATIONS) {
    if (q.includes(loc)) return { isGeo: true, location: loc };
  }
  return { isGeo: false, location: null };
}

export function scoreKeywordOpportunity(
  obs: QueryObservation,
  minImpressions = 10
): KeywordOpportunity {
  const qLower = obs.query.toLowerCase();
  const isBranded = /\btn\s*webz\b|\bnithish\b/i.test(qLower);
  const { isGeo, location } = detectGeographicKeyword(obs.query);

  const posDelta =
    obs.prevPosition !== undefined && obs.prevPosition !== null
      ? Number((obs.prevPosition - obs.position).toFixed(2)) // positive = improved
      : null;
  const ctrDelta =
    obs.prevCtr !== undefined && obs.prevCtr !== null
      ? Number((obs.ctr - obs.prevCtr).toFixed(4))
      : null;

  const confidence: "HIGH" | "MEDIUM" | "LOW" =
    obs.impressions >= 100 ? "HIGH" : obs.impressions >= minImpressions ? "MEDIUM" : "LOW";

  // Explainable 0-100 prioritization score
  const impressionsScore = Math.min(25, Math.round(Math.log10(Math.max(1, obs.impressions)) * 10));
  const commercialHits = COMMERCIAL_TERMS.filter((t) => qLower.includes(t)).length;
  const commercialRelevance = Math.min(25, commercialHits * 7 + (isGeo ? 6 : 0));

  let rankingOpportunity = 5;
  if (obs.position >= 4 && obs.position <= 10) rankingOpportunity = 20;
  else if (obs.position > 10 && obs.position <= 20) rankingOpportunity = 15;
  else if (obs.position <= 3) rankingOpportunity = 10;

  const expectedCtr = expectedCtrForPosition(obs.position);
  const ctrGap = Math.max(0, expectedCtr - obs.ctr);
  const ctrOpportunity = Math.min(15, Math.round((ctrGap / expectedCtr) * 15));

  let trendScore = 5;
  if (posDelta !== null) {
    if (posDelta >= 1.5) trendScore = 10;
    else if (posDelta <= -2) trendScore = 2;
  }

  const confidenceBonus = confidence === "HIGH" ? 5 : confidence === "MEDIUM" ? 3 : 0;
  const opportunityScore = Math.min(
    100,
    impressionsScore + commercialRelevance + rankingOpportunity + ctrOpportunity + trendScore + confidenceBonus
  );

  let category: KeywordOpportunityCategory = "NEW_DISCOVERY";
  if (isBranded) {
    category = "BRANDED";
  } else if (obs.impressions < minImpressions) {
    category = commercialHits > 0 ? "NEW_DISCOVERY" : "CONTENT_GAP";
  } else if (posDelta !== null && posDelta <= -3) {
    category = "DECLINING";
  } else if (obs.position <= 5 && obs.ctr >= expectedCtr * 0.9) {
    category = "STRONG_PERFORMER";
  } else if (obs.position >= 4 && obs.position <= 20) {
    category = "QUICK_WIN";
  } else if (obs.ctr < expectedCtr * 0.65) {
    category = "CTR_OPPORTUNITY";
  } else if (!obs.page) {
    category = "CONTENT_GAP";
  }

  return {
    query: obs.query,
    landingPage: obs.page,
    clicks: obs.clicks,
    impressions: obs.impressions,
    ctr: obs.ctr,
    position: obs.position,
    positionDelta: posDelta,
    ctrDelta,
    category,
    opportunityScore,
    confidence,
    scoreBreakdown: {
      impressionsScore,
      commercialRelevance,
      rankingOpportunity,
      ctrOpportunity,
      trendScore,
      confidenceBonus,
    },
    isGeographicKeyword: isGeo,
    detectedLocation: location,
  };
}

export function analyzeKeywordOpportunities(
  observations: QueryObservation[],
  minImpressions = 10
): KeywordOpportunity[] {
  return observations
    .map((o) => scoreKeywordOpportunity(o, minImpressions))
    .sort((a, b) => b.opportunityScore - a.opportunityScore);
}

function jaccardSimilarity(a: string, b: string): number {
  const stop = new Set(["the", "and", "in", "for", "of", "to", "a", "tnwebz", "|", "-"]);
  const tok = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2 && !stop.has(w))
    );
  const setA = tok(a);
  const setB = tok(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const w of setA) if (setB.has(w)) inter++;
  return inter / (setA.size + setB.size - inter);
}

const WATCH_CLUSTERS: { topic: string; paths: string[]; overlapType: CannibalizationFinding["overlapType"] }[] = [
  {
    topic: "Tambaram local pages",
    paths: ["/locations/tambaram", "/locations/tambaram-west", "/locations/tambaram-sanatorium"],
    overlapType: "LOCATION_ALTERNATION",
  },
  {
    topic: "Guindy local pages",
    paths: ["/locations/guindy", "/locations/guindy-industrial-estate", "/locations/guindy-national-park"],
    overlapType: "LOCATION_ALTERNATION",
  },
  {
    topic: "OMR corridor pages",
    paths: ["/locations/omr", "/locations/siruseri", "/locations/kelambakkam"],
    overlapType: "LOCATION_ALTERNATION",
  },
  {
    topic: "Website vs Business Website Development",
    paths: ["/services/website-development", "/services/business-website-development"],
    overlapType: "INTENT_OVERLAP",
  },
];

export function detectCannibalization(
  pages: CrawledPage[],
  observations: QueryObservation[] = []
): CannibalizationFinding[] {
  const findings: CannibalizationFinding[] = [];
  const pageByPath = new Map(pages.map((p) => [p.path, p]));

  // 1. Query-based landing page competition
  const queryPages = new Map<string, Set<string>>();
  for (const obs of observations) {
    if (!obs.page || obs.impressions < 10) continue;
    const set = queryPages.get(obs.query.toLowerCase()) ?? new Set<string>();
    set.add(obs.page);
    queryPages.set(obs.query.toLowerCase(), set);
  }

  for (const [query, urlsSet] of queryPages) {
    if (urlsSet.size <= 1) continue;
    const urls = Array.from(urlsSet);
    const hasHome = urls.some((u) => {
      try {
        return new URL(u).pathname === "/";
      } catch {
        return u === "/";
      }
    });
    const hasService = urls.some((u) => u.includes("/services/"));
    const hasBlog = urls.some((u) => u.includes("/blog/"));

    let overlapType: CannibalizationFinding["overlapType"] = "INTENT_OVERLAP";
    if (hasHome && hasService) overlapType = "HOMEPAGE_VS_SERVICE";
    else if (hasBlog && hasService) overlapType = "BLOG_VS_SERVICE";

    findings.push({
      queryOrTopic: query,
      competingUrls: urls,
      overlapType,
      severity: overlapType === "HOMEPAGE_VS_SERVICE" ? "HIGH" : "MEDIUM",
      similarityScore: 0.8,
      legitimateMultiVisibility: urls.length === 2 && hasBlog && hasService,
      recommendation:
        overlapType === "HOMEPAGE_VS_SERVICE"
          ? "Strengthen anchor links from homepage to the dedicated service page and differentiate H1/meta intent."
          : "Clarify primary intent per URL and link supporting pages back to the primary commercial target.",
    });
  }

  // 2. Watch-cluster & metadata similarity checks across crawled pages
  for (const cluster of WATCH_CLUSTERS) {
    const matched = cluster.paths.map((p) => pageByPath.get(p)).filter((x): x is CrawledPage => Boolean(x));
    if (matched.length < 2) continue;

    let maxSim = 0;
    for (let i = 0; i < matched.length; i++) {
      for (let j = i + 1; j < matched.length; j++) {
        const sim = jaccardSimilarity(
          `${matched[i].title} ${matched[i].h1Text}`,
          `${matched[j].title} ${matched[j].h1Text}`
        );
        if (sim > maxSim) maxSim = sim;
      }
    }

    if (maxSim >= 0.55) {
      findings.push({
        queryOrTopic: cluster.topic,
        competingUrls: matched.map((m) => m.url),
        overlapType: cluster.overlapType,
        severity: maxSim >= 0.75 ? "HIGH" : "MEDIUM",
        similarityScore: Number(maxSim.toFixed(2)),
        legitimateMultiVisibility: false,
        recommendation:
          "Differentiate H1, title, and local/service use cases so each URL targets distinct commercial intent.",
      });
    }
  }

  return findings;
}
