# TNWebz Phase 5 — Service Page SEO, AEO & GEO Report

**Website:** https://tnwebz.com  
**Date:** 2026-12-29  
**Scope:** `/services` + all 8 individual service pages (local verification only, not deployed)

---

## Page-by-Page Summary

| Page | Primary Target Cluster | Key Phase 5 Improvements | FAQ Count | Key Internal Links | Status |
|---|---|---|---|---|---|
| `/services` | Website, app & software development services | Categorized into 3 groups (*Websites & Growth*, *Apps & Custom Software*, *Optimization & Support*), added selection guidance, dynamic pricing box (`₹7,499`/`₹14,999`/`from ₹29,999`), links to `/faq`, `/portfolio`, `/locations` | — | All 8 services, `/faq`, `/portfolio`, `/locations` | Verified (HTTP 200) |
| `/services/website-development` | Website development, web design, custom website development | Confirmed lifetime renewal & Pro/Ent source-code handover FAQs; `PricingComparison`; 3 matched web projects | 6 | 4 related services, 3 projects, `/services`, `/faq`, `/portfolio`, `/contact`, 11 locations | Verified (HTTP 200) |
| `/services/business-website-development` | Business website development, small business & corporate websites | Updated title to include Chengalpattu & Chennai; added in-person/Tamil consultation FAQ; `BusinessVsEcommerceComparison`; 3 matched projects | 5 | 4 related services, 3 projects, `/services`, `/faq`, `/portfolio`, `/contact`, 11 locations | Verified (HTTP 200) |
| `/services/ecommerce-development` | E-commerce website development, online store development | Updated title to Chengalpattu & Chennai; added custom pricing factors & inventory integration FAQs; `BusinessVsEcommerceComparison`; 2 retail projects | 5 | 4 related services, 2 projects, `/services`, `/faq`, `/portfolio`, `/contact`, 11 locations | Verified (HTTP 200) |
| `/services/web-application-development` | Custom web application development, dashboards & portals | Updated title to Chengalpattu & Chennai; added role-based auth & custom pricing FAQs; honest portfolio link | 5 | 3 related services, `/portfolio`, `/services`, `/faq`, `/contact`, 11 locations | Verified (HTTP 200) |
| `/services/mobile-app-development` | Mobile app development (Android & iOS) | Added notifications/offline scoping FAQ alongside app store publishing FAQ; `WebsiteVsAppComparison`; honest portfolio link | 5 | 3 related services, `/portfolio`, `/services`, `/faq`, `/contact`, 11 locations | Verified (HTTP 200) |
| `/services/website-redesign` | Website redesign services, website modernization | Updated title to Chengalpattu & Chennai; added URL/SEO migration & pricing factor FAQs; `RedesignVsNewComparison`; honest portfolio link | 5 | 3 related services, `/portfolio`, `/services`, `/faq`, `/contact`, 11 locations | Verified (HTTP 200) |
| `/services/custom-software-development` | Custom business software, billing & inventory software | Added explicit source code handover FAQ + aligned requirement-dependent offline/thermal-printer FAQ; `CustomVsSubscriptionComparison` | 5 | 3 related services, `/portfolio`, `/services`, `/faq`, `/contact`, 11 locations | Verified (HTTP 200) |
| `/services/website-maintenance` | Website maintenance & technical support | Updated title to Chengalpattu & Chennai; removed unverified `"immediate response"` claim; added backups/security & pricing FAQs | 5 | 3 related services, `/portfolio`, `/services`, `/faq`, `/contact`, 11 locations | Verified (HTTP 200) |

---

## Pricing, Policy & Structured Data Verification
- Official website package prices (`Starter ₹7,499`, `Professional ₹14,999`, `Enterprise from ₹29,999`) sourced from `src/lib/pricing-config.ts`.
- Confirmed policies applied verbatim: Pro/Enterprise-only source code handover, lifetime domain/hosting renewals under eligible packages, by-appointment in-person consultations in Chengalpattu & Chennai, and requirement-dependent offline billing/thermal printer compatibility.
- **No unverified fixed prices** invented for mobile apps, e-commerce, custom software, or maintenance.
- **No unverified support SLAs** or backup guarantees invented.
- All 9 routes emit valid `Service` / `CollectionPage` + `ItemList`, `BreadcrumbList`, and `FAQPage` JSON-LD with exact server-rendered HTML parity (**124 nodes audited, 0 issues**).

## Future Service Page Opportunities (Not Built in Phase 5)
| Opportunity | Genuine Capability | Distinct Intent | Evidence Available | Recommendation |
|---|---|---|---|---|
| Billing software development | Yes | High | Needs verified project asset (e.g., Magilchi Nuts) | Defer until case study verified |
| Inventory management software | Yes | High | Needs verified project asset | Defer until case study verified |
| Restaurant billing software | Yes | Medium–High | Needs verified project asset | Defer until case study verified |
| Portfolio website development | Yes | Medium | Strong (`photo-studio`, `gprs-photography`, `subha-modeling-studio`) | Good Phase 6/7 candidate |
| Landing page development | Yes | Medium | Overlaps `website-development` | Keep inside `website-development` for now |
| CRM development | Capable | Medium | No public project proof | Defer until case study exists |
| Android app development | Capable | High | Overlaps `mobile-app-development` | Keep inside `mobile-app-development` until app proof exists |
| Website speed optimization | Capable | Medium | Overlaps `website-redesign` / `website-maintenance` | Keep inside existing services for now |

## Build & SEO Audit Results
- `npx eslint` (Phase 5 files): **0 errors, 0 warnings**.
- `npm run build`: **55/55** routes built cleanly.
- `node scripts/seo-audit.mjs http://127.0.0.1:3035`: **48 URLs, 0 critical errors, 0 warnings, avg click depth 0.98**.
- `py scripts/seo_audit.py http://127.0.0.1:3035 --build-manifest .next/prerender-manifest.json`: **48 pages, 2,089 distinct internal links per source, 40 same-origin assets, 124 JSON-LD nodes, 0 issues**.

## Remaining Issues
- None locally. Live indexing of the 8 service pages requires deployment and Search Console URL Inspection / sitemap resubmission.

---

## Dynamic Pricing Synchronization (Additional Phase 5 Task)

### Architecture Implemented
- **`src/lib/pricing-server.ts`** *(new)*: Server-compatible loader (`getLivePricingTiers()`, `applyPricingTokens()`) fetching Firestore's REST endpoint `https://firestore.googleapis.com/v1/projects/tnwebz/databases/(default)/documents/settings/pricing` with `next: { revalidate: 300, tags: ["pricing"] }` (5-minute ISR cache) and a 2.5s timeout, falling back safely to validated `src/lib/pricing-config.ts` (`Starter ₹7,499`, `Professional ₹14,999`, `Enterprise from ₹29,999`). Supports `TNWEBZ_PRICING_ENDPOINT` for isolated local testing.
- **Synchronized Consumers:**
  - `src/app/page.tsx`: `generateMetadata()`, `PricingSection` (`initialTiers`), `PricingComparison`, `buildHomeFaqs()`, `FAQPage` JSON-LD, and `OfferCatalog` JSON-LD.
  - `src/app/faq/page.tsx`: `generateMetadata()`, dynamic FAQ answers, `PricingComparison`, `WebsiteVsAppComparison`, and `FAQPage` JSON-LD.
  - `src/app/services/page.tsx`: `generateMetadata()` and Published Website Packages summary box.
  - `src/app/services/[slug]/page.tsx` & `src/components/sections/service-page-content.tsx`: `PricingComparison`, `WebsiteVsAppComparison`, service FAQs, and `FAQPage` JSON-LD.
  - `src/app/locations/[city]/page.tsx`: Location FAQs, `whyWebsite` copy, and `FAQPage` JSON-LD.
  - `src/app/llms.txt/route.ts` *(replaces static `public/llms.txt`)*: Serves dynamic `text/plain; charset=utf-8` with live Starter, Professional, and Enterprise prices (`s-maxage=300`).
- **Secure Revalidation (`src/app/api/revalidate-pricing/route.ts`):** Token-protected `POST` endpoint requiring `Authorization: Bearer <REVALIDATE_SECRET>` (returns `503` when `REVALIDATE_SECRET` is unset, `401` on mismatch; no unauthenticated public revalidation allowed).

### Isolated Mock Price Verification
- Tested with a local mock Firestore REST server (`127.0.0.1:3991`, `TNWEBZ_PRICING_ENDPOINT`) returning temporary test prices (`Starter: ₹8,888`, `Professional: ₹16,666`, `Enterprise: ₹33,333`) with **zero writes to production Firestore**:
  - Verified `/`, `/faq`, `/services`, `/services/website-development`, `/locations/chennai`, and `/llms.txt` all rendered `8,888` / `16,666` / `33,333` with `7,499` absent.
- Restored clean official production build (`57/57` routes), re-verified `npm run seo:audit:node` (**48 URLs, 0 errors, 0 warnings**), `npm run seo:audit` (**48 pages, 124 JSON-LD nodes, 0 issues**), `/llms.txt` (`₹7,499` / `₹14,999` / `₹29,999`), and `POST /api/revalidate-pricing` unauthenticated rejection (`503`).

### External Configuration Notes
- **Automatic 5-minute refresh:** Works out of the box via Next.js ISR (`revalidate: 300`).
- **Instant on-demand revalidation (optional):** Set `REVALIDATE_SECRET` in hosting environment variables to trigger `POST /api/revalidate-pricing` from an authorized backend/webhook after admin saves.
- **Firestore read rule:** `settings/pricing` must remain publicly readable via Firestore REST for server-side reads; otherwise the loader safely falls back to `src/lib/pricing-config.ts`.
