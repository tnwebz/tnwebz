export type OperatingMode = "monitor" | "assisted" | "safe_auto";
export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type IssueLifecycle =
  | "OPEN"
  | "CONFIRMED"
  | "REPAIR_PROPOSED"
  | "LOCALLY_FIXED"
  | "PRODUCTION_VERIFIED"
  | "RESOLVED"
  | "REOPENED";

export type JobState = "pending" | "running" | "completed" | "failed" | "skipped";
export type IntegrationStatus = "CONFIGURED" | "UNCONFIGURED" | "ERROR";

export interface AutopilotConfig {
  siteId: string;
  siteUrl: string;
  enabled: boolean;
  intervalHours: number;
  mode: OperatingMode;
  timezone: string;
  autoRepair: boolean;
  autoDeploy: boolean;
  indexnowSubmit: boolean;
  dryRun: boolean;
  crawlConcurrency: number;
  requestDelayMs: number;
  retryLimit: number;
  apiTimeoutMs: number;
  maxDurationMs: number;
  logRetentionDays: number;
  backupRetentionCount: number;
  dbPath: string;
  reportsDir: string;
  logsDir: string;
  backupsDir: string;
  lockFilePath: string;
  googleServiceAccountKeyPath: string;
  gscPropertyUrl: string;
  ga4PropertyId: string;
  bingApiKey: string;
  indexnowKey: string;
  psiApiKey: string;
  psiSampleIntervalDays: number;
  // Phase 12.2 & 12.4 Intelligence & Zero-Cost AI Configuration
  aiEnabled: boolean;
  aiProvider: "none" | "gemini";
  aiFreeOnly: boolean;
  aiFreeTierConfirmed: boolean;
  aiModel: string;
  aiApiKey: string;
  aiEndpoint: string;
  aiMaxInputTokens: number;
  aiMaxInputTokensPerCycle: number;
  aiMaxOutputTokens: number;
  aiMaxRequestsPerCycle: number;
  aiMaxRequestsPerDay: number;
  aiMaxRequestsPerMonth: number;
  aiDailySpendLimitUsd: number;
  aiMonthlySpendLimitUsd: number;
  editorialCooldownDays: number;
  maxInternalLinksPerPage: number;
  maxModifiedPagesPerCycle: number;
  competitorIntervalDays: number;
  blogIntervalDays: number;
  freshnessIntervalDays: number;
  // Phase 12.6 Controlled Git Push & Windows Notifications
  autoGitPush: boolean;
  gitRemote: string;
  gitBranch: string;
  windowsNotifications: boolean;
}

export interface CrawledPage {
  url: string;
  path: string;
  status: number;
  responseTimeMs: number;
  redirectDestination: string | null;
  canonicalUrl: string | null;
  title: string;
  metaDescription: string;
  h1Count: number;
  h1Text: string;
  headingsJson: string;
  contentLength: number;
  contentFingerprint: string;
  metadataFingerprint: string;
  linksFingerprint: string;
  schemaFingerprint: string;
  indexable: boolean;
  robotsDirectives: string;
  schemaTypes: string[];
  faqCount: number;
  faqMismatch: boolean;
  inboundLinks: number;
  outboundLinks: string[];
  brokenOutboundLinks: string[];
  imgsMissingAlt: number;
  inSitemap: boolean;
  clickDepth: number | null;
  lastModifiedHeader: string | null;
  hasOutdatedPrice: boolean;
  hasLocalhostRef: boolean;
  hasDuplicateBrandSuffix: boolean;
}

export interface DetectedIssue {
  ruleId: string;
  url: string;
  severity: Severity;
  title: string;
  description: string;
  evidence: string;
  status: IssueLifecycle;
}

export interface RepairRule {
  ruleId: string;
  problemDescription: string;
  riskClassification: "LOW" | "MEDIUM" | "HIGH";
  allowlistedSafeAuto: boolean;
  validationRequirements: string[];
  rollbackInstructions: string;
}

export interface RepairProposal {
  ruleId: string;
  url: string;
  targetFile: string;
  description: string;
  riskClassification: "LOW" | "MEDIUM" | "HIGH";
  patchPreview: string;
  rollbackInstructions: string;
  applied: boolean;
  status: "PROPOSED" | "APPLIED_ISOLATED" | "REJECTED" | "ROLLED_BACK";
}

export interface DashboardSummarySnapshot {
  siteId: string;
  siteUrl: string;
  lastRunId: string | null;
  lastRunStatus: string | null;
  lastSuccessfulRunAtUtc: string | null;
  lastSuccessfulRunAtIst: string | null;
  nextDueAtUtc: string | null;
  nextDueAtIst: string | null;
  totalPages: number;
  openIssuesBySeverity: Record<Severity, number>;
  integrations: Record<string, IntegrationStatus>;
}

// ==================================================
// Phase 12.2 — Intelligence & Optimization Types
// ==================================================

export type KeywordOpportunityCategory =
  | "QUICK_WIN"
  | "CTR_OPPORTUNITY"
  | "DECLINING"
  | "NEW_DISCOVERY"
  | "CONTENT_GAP"
  | "STRONG_PERFORMER"
  | "BRANDED";

export interface KeywordOpportunity {
  query: string;
  landingPage: string | null;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  positionDelta: number | null;
  ctrDelta: number | null;
  category: KeywordOpportunityCategory;
  opportunityScore: number;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  scoreBreakdown: Record<string, number>;
  isGeographicKeyword: boolean;
  detectedLocation: string | null;
}

export interface CannibalizationFinding {
  queryOrTopic: string;
  competingUrls: string[];
  overlapType: "INTENT_OVERLAP" | "LOCATION_ALTERNATION" | "HOMEPAGE_VS_SERVICE" | "BLOG_VS_SERVICE" | "DUPLICATE_METADATA";
  severity: Severity;
  similarityScore: number;
  legitimateMultiVisibility: boolean;
  recommendation: string;
}

export interface LocationIntelRecord {
  url: string;
  slug: string;
  cityName: string;
  isPriorityMarket: boolean;
  impressions: number | null;
  clicks: number | null;
  avgPosition: number | null;
  indexingStatus: string;
  contentCompletenessScore: number;
  hasServiceLinks: boolean;
  hasPortfolioEvidence: boolean;
  hasFaqCoverage: boolean;
  hasUnsupportedAddressClaim: boolean;
  recommendation: string | null;
}

export interface CompetitorGapFinding {
  competitorName: string;
  competitorUrl: string;
  category: string;
  gapType: "TOPIC_GAP" | "FAQ_GAP" | "SERVICE_OPPORTUNITY" | "DIFFERENTIATOR";
  topic: string;
  recommendation: string;
}

export interface AeoQuestionRecord {
  question: string;
  category: string;
  targetUrl: string;
  hasDirectAnswer: boolean;
  hasQuestionHeading: boolean;
  hasSchemaMatch: boolean;
  issueType: "MISSING_ANSWER" | "OUTDATED_PRICE" | "CONTRADICTORY_POLICY" | "FAQ_SCHEMA_MISMATCH" | "DUPLICATE_QUESTION" | "OK";
  suggestion: string | null;
}

export interface GeoObservationRecord {
  question: string;
  provider: string;
  modelOrSurface: string;
  observedAt: string;
  searchGrounded: boolean;
  tnwebzMentioned: boolean;
  tnwebzCited: boolean;
  citedUrl: string | null;
  otherBrands: string[];
  inaccurateInfo: string | null;
  limitations: string;
  status: "COMPLETED" | "UNCONFIGURED" | "UNAVAILABLE" | "ERROR";
}

export interface GeoVisibilityMetrics {
  completedObservations: number;
  brandMentionRate: number | null;
  citationRate: number | null;
  accurateInfoRate: number | null;
}

export interface BrandMentionFinding {
  surface: string;
  url: string;
  issueType: "SPELLING_INCONSISTENCY" | "MISSING_ENTITY" | "GOVERNMENT_AMBIGUITY" | "FOUNDER_MISMATCH" | "OK";
  severity: Severity;
  details: string;
}

export interface ContentProposal {
  targetUrl: string;
  reason: string;
  evidence: string;
  currentContent: string;
  proposedReplacement: string;
  expectedBenefit: string;
  riskClassification: "LOW" | "MEDIUM" | "HIGH";
  confidence: "HIGH" | "MEDIUM" | "LOW";
  requiredVerification: string;
  originalFingerprint: string;
  rollbackInfo: string;
  status: "PROPOSED" | "REJECTED" | "VALIDATED_LOCAL" | "APPLIED";
  rejectReason?: string;
}

export interface InternalLinkSuggestion {
  sourceUrl: string;
  targetUrl: string;
  anchorText: string;
  relevanceScore: number;
  reason: string;
  safeAutoEligible: boolean;
  applied: boolean;
}

export interface ArticleBrief {
  title: string;
  slug: string;
  opportunityType: "NEW_ARTICLE" | "IMPROVE_EXISTING" | "FAQ_ADDITION" | "PRICING_GUIDE" | "COMPARISON_GUIDE" | "CASE_STUDY";
  searchIntent: string;
  outline: string[];
  directAnswer: string;
  internalLinks: string[];
  requiredSources: string[];
  missingFactualInfo: string[];
  status: "draft";
}

export interface DecisionAction {
  url: string;
  category: string;
  priority: Severity;
  decision: "PROPOSE" | "NO_ACTION" | "COOLDOWN_SKIP" | "REJECTED";
  reason: string;
  evidence: string;
}

export interface OptimizationHistoryRecord {
  url: string;
  changeCategory: string;
  changedAt: string;
  prevFingerprint: string;
  newFingerprint: string;
  evalWindowDays: 7 | 14 | 28;
  outcome: "POSITIVE" | "NEGATIVE" | "STABLE" | "INSUFFICIENT_DATA" | "INCONCLUSIVE";
  rollbackRecommended: boolean;
}

export interface AiUsageSummary {
  provider: string;
  model: string;
  mode: "RULE_BASED" | "HYBRID" | "FALLBACK";
  freeOnly: boolean;
  freeTierConfirmed: boolean;
  requestsThisCycle: number;
  requestsToday: number;
  requestsThisMonth: number;
  maxRequestsPerCycle: number;
  maxRequestsPerDay: number;
  maxRequestsPerMonth: number;
  tokensInThisCycle: number;
  maxInputTokensPerCycle: number;
  dailySpendUsd: number;
  monthlySpendUsd: number;
  dailyLimitUsd: number;
  monthlyLimitUsd: number;
  cacheHits: number;
  cacheMisses: number;
  quotaExhausted: boolean;
  lastAiAnalysisAt: string | null;
}

export type TaskGroupName =
  | "technical_monitoring"
  | "search_intelligence"
  | "hybrid_ai_optimization"
  | "comprehensive_audit"
  | "competitive_intelligence"
  | "strategic_evaluation";

export interface ScheduledTaskGroupState {
  groupName: TaskGroupName;
  label: string;
  intervalHours: number;
  frequencyLabel: string;
  paused: boolean;
  due: boolean;
  missedIntervals: number;
  lastAttemptAtUtc: string | null;
  lastSuccessAtUtc: string | null;
  lastSuccessAtIst: string | null;
  nextDueAtUtc: string | null;
  nextDueAtIst: string | null;
  lastStatus: string;
  lastDurationMs: number | null;
  failureCount: number;
  lastError: string | null;
  retryAfterAtUtc: string | null;
  reason: string;
}

export interface HybridAiSuggestion {
  targetUrl: string;
  issue: string;
  supportingEvidence: string;
  suggestedImprovement: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  expectedBenefit: string;
  validationRequirements: string[];
  source: "gemini" | "rule_based";
}

export interface IntelligenceDashboardSnapshot {
  siteId: string;
  generatedAtUtc: string;
  keywordOpportunitiesCount: number;
  cannibalizationCount: number;
  aeoIssuesCount: number;
  geoMetrics: GeoVisibilityMetrics;
  contentProposalsCount: number;
  internalLinkSuggestionsCount: number;
  articleBriefsCount: number;
  aiUsage: AiUsageSummary;
}
