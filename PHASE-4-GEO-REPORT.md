# TNWebz Phase 4 — Generative Engine Optimization (GEO) Report

**Website:** https://tnwebz.com  
**Date:** 2026-12-29  
**Scope:** Local implementation & verification only (not deployed)

---

## 1. Confirmed Business Policy Updates Applied
All four owner-confirmed policies are now consistent across visible HTML, pricing tables, FAQs, JSON-LD, and `public/llms.txt`:
- **Source code handover:** Included **only** in **Professional** (`₹14,999`) and **Enterprise** (starting from `₹29,999`) packages (not Starter `₹7,499`).
- **Domain & hosting renewals:** Covered **for life** under packages offering these benefits.
- **In-person consultation:** Available **by appointment** in **Chengalpattu and Chennai**.
- **Offline billing & thermal printer compatibility:** Depends on **project requirements** and is confirmed during scoping.

### Files Updated / Created
- `src/components/sections/pricing-comparison.tsx` — Added `Source Code Handover` row (`Starter: No`, `Professional: Yes`, `Enterprise: Yes`) and updated row label to `Lifetime Domain & Hosting Renewals`.
- `src/app/faq/page.tsx` — Updated FAQ answers for renewals, source code handover, offline billing/thermal printers, and in-person consultations in Chengalpattu & Chennai (exact parity with `FAQPage` JSON-LD).
- `src/components/sections/home-local-faq-section.tsx` — Added appointment-based Chengalpattu & Chennai in-person consultation note to `HOME_FAQS`.
- `src/lib/services-data.ts` — Aligned `custom-software-development` FAQ on offline billing & thermal printers.
- `src/lib/location-data.ts` — Aligned Chennai FAQ with appointment-based in-person consultations in Chennai & Chengalpattu.
- `public/llms.txt` *(new)* — Concise experimental AI discovery summary (`HTTP 200`, `2,302` bytes) listing canonical URLs, confirmed policies, current pricing, services, and contact details.

## 2. Entity & Structured Data Verification
- Unified entity IDs reused consistently across the site:
  - `https://tnwebz.com/#organization`
  - `https://tnwebz.com/#website`
  - `https://tnwebz.com/#business`
- **124 JSON-LD nodes** audited across all 48 public HTML pages with **0 syntax/schema/parity errors**.
- No fabricated ratings, reviews, founder profiles, awards, or physical branch addresses.

## 3. AI Search Crawler Accessibility
- `robots.txt` allows `/` and `/_next/` assets for `Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, and `Claude-SearchBot`, while disallowing `/api/`.
- No repository middleware or auth guard blocks public routes.
- *External check required:* Verify Vercel/Cloudflare WAF or bot-protection dashboards do not return 403/429/CAPTCHA to search crawlers.

## 4. Target AI Search Monitoring Queries (Post-Deployment Only)
Track these in Google AI Overviews, AI Mode, ChatGPT Search, Gemini, Perplexity, and Bing Copilot after deployment (these are **monitoring queries**, not claimed rankings/citations):
- Website development companies in Chengalpattu
- Affordable website developers in Chennai
- Website development under ₹10,000
- Custom software developers in Tamil Nadu
- Offline billing software development companies
- E-commerce website developers in Chennai

## 5. Build & Audit Results
- `npx eslint` (Phase 4 files): **0 errors, 0 warnings**.
- `npm run build`: **55/55** routes built cleanly.
- `node scripts/seo-audit.mjs http://127.0.0.1:3030`: **48 URLs, 0 critical errors, 0 warnings, avg click depth 0.98**.
- `py scripts/seo_audit.py http://127.0.0.1:3030 --build-manifest .next/prerender-manifest.json`: **48 pages, 2,089 distinct internal links per source, 40 same-origin assets, 124 JSON-LD nodes, 0 issues**.
- `/llms.txt`: **HTTP 200 (`2,302` bytes)**.

## 6. Additional Acceptance Checks (Completed)

### Legal & Payment Terms Alignment
- Fixed source code handover wording in `src/app/terms/page.tsx` (lines 222 & 239) to match the confirmed policy: included only in **Professional** and **Enterprise** packages.
- Fixed source code handover & domain/hosting renewal wording in `src/app/payment-terms/page.tsx` (lines 180, 216–217) to match the confirmed policies: source code handover applies only to Professional & Enterprise, and lifetime domain/hosting renewals apply to packages offering those benefits.

### Admin Pricing Sync Finding (Honest Architecture Note)
- `src/lib/pricing-config.ts` (`Starter ₹7,499`, `Professional ₹14,999`, `Enterprise from ₹29,999`) drives all **SSR HTML, metadata, `PricingComparison`, FAQs, and `OfferCatalog` JSON-LD**.
- `PricingSection` (`"use client"`) reads live overrides from Firestore `settings/pricing` **after client hydration only**. No production Firestore data was modified. To propagate admin Firestore edits into static SSR metadata/schema automatically, the site would need server-side Firestore reads or on-demand revalidation on save (pending a future phase).

### Crawler Rules vs HTTP Headers
- HTTP headers verified on port `3032`: `/`, `/faq` (`text/html; charset=utf-8`), `/llms.txt` (`text/plain; charset=UTF-8`), `/robots.txt` (`text/plain`), `/sitemap.xml` (`application/xml`) — all **HTTP 200**, **`X-Robots-Tag: None`**.
- `robots.txt` (`User-Agent: * / Allow: / / Disallow: /api/`) permits both **AI search crawlers** (`Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`) and **training crawlers** (`GPTBot`, `ClaudeBot`, `Google-Extended`). Training crawler policy was intentionally left unchanged without owner authorization.

### GEO Monitoring Baseline (Post-Deployment Only)
| Target Query | Intended Landing Page | Verified Supporting Content | Live Citation Status |
|---|---|---|---|
| Website development companies in Chengalpattu | `/locations/chengalpattu` | Localized H1, services, FAQs, JSON-LD | Unverified (pre-deploy) |
| Affordable website developers in Chennai | `/locations/chennai` | ₹7,499 Starter package, FAQs, consultation policy | Unverified (pre-deploy) |
| Website development under ₹10,000 | `/#pricing` & `/faq` | `pricing-config.ts`, `PricingComparison`, `OfferCatalog` | Unverified (pre-deploy) |
| Custom software developers in Tamil Nadu | `/services/custom-software-development` | Scoping process, comparison table, FAQs | Unverified (pre-deploy) |
| Offline billing software development companies | `/services/custom-software-development` | Confirmed requirement-dependent scoping FAQ | Unverified (pre-deploy) |
| E-commerce website developers in Chennai | `/services/ecommerce-development` | Related retail builds, Business vs E-Commerce table | Unverified (pre-deploy) |

### Phase 3 vs Phase 4 Audit Comparison (Zero Regressions)
| Metric | Phase 3 (port 3028) | Phase 4 (port 3032) |
|---|---|---|
| Build routes | 55/55 | 55/55 |
| Sitemap URLs | 48 | 48 |
| Node SEO audit errors / warnings | 0 / 0 | 0 / 0 |
| Python SEO audit issues | 0 | 0 |
| JSON-LD nodes | 124 | 124 |
| Average click depth from `/` | 0.98 | 0.98 |
| HTML bytes | 3,847,167 | 3,854,542 |
| `/llms.txt` | — | HTTP 200 (2,302 bytes) |

## 7. Compact Final Checklist
- [x] **Locally verified:** All 48 routes, confirmed policies, legal/payment alignment, JSON-LD entities (124 nodes), `llms.txt` HTTP 200, `X-Robots-Tag: None`, `robots.txt`, `sitemap.xml`, `npm run build` (55/55), ESLint (0 errors), Node & Python SEO audits (0 issues).
- [ ] **Externally unverified (post-deployment):** Live Vercel/Cloudflare WAF/bot rules, Search Console & Bing sitemap submission, Google Rich Results Test, live AI citations for the 6 monitoring queries.
- [ ] **Pending future phase / owner decision:** Server-side Firestore revalidation for live admin price changes (optional), verified customer reviews, founder bio/photo, and AI training crawler preference (`GPTBot`/`ClaudeBot`/`Google-Extended`).
