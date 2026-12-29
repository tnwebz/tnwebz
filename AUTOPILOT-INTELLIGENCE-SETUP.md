# TNWebz SEO Autopilot — Phase 12.2 Intelligence & Optimization Setup

## Overview
Phase 12.2 extends the Phase 12.1 `automation/` engine with SEO, AEO, GEO, Local SEO, Competitor, Content Optimization, Internal Linking, Blog Discovery, and Decision Engine modules on top of the existing SQLite database (`%LOCALAPPDATA%\TNWebz\autopilot\autopilot.db`) and 3-day scheduler.

## Database Migration
- **Migration v2 (`phase_12_2_intelligence_schema`)** adds 14 tables: `keyword_opportunities`, `query_clusters`, `cannibalization_findings`, `location_performance`, `competitor_snapshots`, `aeo_questions`, `geo_observations`, `brand_mentions`, `content_gaps`, `article_briefs`, `content_proposals`, `internal_link_proposals`, `optimization_history`, and `ai_usage`.

## Scheduled Cadences
- **Every 3 days:** Keyword performance, technical opportunities, AEO readiness, GEO readiness, local SEO completeness, internal linking, and decision engine.
- **Every 7 days:** Blog opportunity discovery & draft article brief generation (`AUTOPILOT_BLOG_INTERVAL_DAYS=7`).
- **Every 14 days:** Competitor monitoring & topic gap analysis (`AUTOPILOT_COMPETITOR_INTERVAL_DAYS=14`).
- **Every 28 days:** Editorial cooldown (`AUTOPILOT_EDITORIAL_COOLDOWN_DAYS=28`) and optimization outcome evaluation windows (`7d`, `14d`, `28d`).

## AI Provider & Cost Controls (Disabled by Default)
Configured in `.env.autopilot` (see `.env.autopilot.example`):
- `AUTOPILOT_AI_ENABLED=false`
- `AUTOPILOT_AI_PROVIDER=none` (`none` | `openai` | `gemini` | `local`)
- `AUTOPILOT_AI_MAX_INPUT_TOKENS=2000`
- `AUTOPILOT_AI_MAX_OUTPUT_TOKENS=1000`
- `AUTOPILOT_AI_MAX_REQUESTS_PER_CYCLE=5`
- `AUTOPILOT_AI_DAILY_SPEND_LIMIT_USD=0.50`
- `AUTOPILOT_AI_MONTHLY_SPEND_LIMIT_USD=5.00`

All deterministic analysis (keyword scoring, cannibalization, local SEO, AEO/GEO readiness, internal linking, article briefs, business protection) runs with zero AI API usage.

## CLI Commands
- `npm run autopilot:keywords`
- `npm run autopilot:local`
- `npm run autopilot:competitors`
- `npm run autopilot:aeo`
- `npm run autopilot:geo`
- `npm run autopilot:content`
- `npm run autopilot:links`
- `npm run autopilot:opportunities`
- `npm run autopilot:proposals`
- `npm run autopilot:intelligence`
- `npm run autopilot:ai-usage`
