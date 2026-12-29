# TNWebz Phase 11 — Production Deployment, External SEO & AI Search Visibility Report

**Website:** https://tnwebz.com  
**Date:** 2026-12-29  
**Local Readiness:** **READY FOR DEPLOYMENT** (`63/63` build routes, `54` sitemap URLs, `0` Node/Python SEO audit issues)  
**Live Host Status (Read-Only Check 2026-12-29):** Live `https://tnwebz.com` still serves the pre-optimization build (`/llms.txt`, `/pricing`, and `/blog` returned `HTTP 404`; `/sitemap.xml` is `7,911` bytes). Production verification is **pending deployment authorization**.

---

## 1. Post-Deployment Verification Runbook
Immediately after authorized deployment to `https://tnwebz.com`:
1. Confirm `http://` and `www.` redirect permanently to `https://tnwebz.com`.
2. Verify HTTP 200 on `/`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/services`, `/locations`, `/locations/omr`, `/pricing`, `/blog`, `/about`, and `/contact`.
3. Run live audits:
   - `node scripts/seo-audit.mjs https://tnwebz.com`
   - `py scripts/seo_audit.py https://tnwebz.com`
4. Verify Vercel/Cloudflare WAF does not return `403`/`429`/CAPTCHA to `Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, or `Claude-SearchBot`.

---

## 2. Google Search Console Indexing Plan (54 Sitemap URLs)
**Baseline:** 47 submitted, 11 indexed, 36 discovered not indexed (0/8 services, 4/21 locations, 1/7 portfolio). Use GSC page filter regex `^https://tnwebz\.com/` to exclude client subdomains.

- **Priority 1 (Core Commercial):** `/`, `/services`, all 8 `/services/*`, `/pricing`
- **Priority 2 (Local Search):** `/locations/chengalpattu`, `/locations/chennai`, `/locations/guduvancheri`, `/locations/maraimalai-nagar`, `/locations/singaperumal-koil`, `/locations/tambaram`, `/locations/urapakkam`, `/locations/omr`, `/locations/siruseri`, `/locations/kelambakkam`
- **Priority 3 (Authority & Content):** `/about`, `/contact`, `/faq`, `/portfolio`, `/blog`, all 4 `/blog/*`, all 7 `/work/*`, remaining 12 `/locations/*`

**Actions:** Confirm DNS TXT/HTML verification → resubmit `https://tnwebz.com/sitemap.xml` → inspect Priority 1 & 2 URLs → verify Google-selected canonical = `https://tnwebz.com/...` → request indexing selectively (avoid Google Indexing API for standard business pages).

---

## 3. Bing Webmaster Tools & IndexNow
- **Implemented:** `scripts/indexnow.mjs` + `npm run seo:indexnow` (defaults to `--dry-run`; verified **54 eligible main-domain URLs** on port `3058`, zero external requests sent).
- **Important:** IndexNow submits to Bing/Yandex/Seznam/Naver — **not Google**.
- **Activation:** Import `tnwebz.com` from GSC in Bing Webmaster Tools, submit `https://tnwebz.com/sitemap.xml`, place `public/<INDEXNOW_KEY>.txt`, deploy, and run `INDEXNOW_KEY=<key> node scripts/indexnow.mjs --submit --urls /pricing,/blog,/locations/omr`.

---

## 4. Google Business Profile (GBP) Optimization Checklist
- **Official Name:** `TNWebz` *(do not stuff keywords into the business name)*
- **Website:** `https://tnwebz.com` | **Phone:** `+91 8608113558` | **Email:** `tnwebzz@gmail.com`
- **Primary Category:** `Website designer` (or `Software company`); **Secondary:** `Software company`, `Internet marketing service`
- **Service-Area Clarity:** Configure as a Service-Area Business (unless an owner-verified public office address is confirmed). **Do not invent branch offices.** Consultations: remote in English & Tamil; in-person by appointment in Chengalpattu and Chennai.
- **Business Description Draft (<750 chars):**
  > TNWebz is a website, mobile app, e-commerce and custom software development studio serving businesses across Chengalpattu district, OMR and Chennai. We build responsive business websites (packages starting from ₹7,499), online stores, Android/iOS mobile apps and tailored billing or workflow software. Consultations are available in English and Tamil remotely or by appointment in Chengalpattu and Chennai.
- **4 GBP Post Drafts (Ready for Owner Approval):**
  1. *Transparent Website Packages:* Starter ₹7,499, Professional ₹14,999, Enterprise from ₹29,999 (Pro & Enterprise include source code handover). Link: `https://tnwebz.com/pricing`
  2. *Custom Billing & Inventory Software:* Tailored billing, inventory tracking and workflow automation for Tamil Nadu businesses. Link: `https://tnwebz.com/services/custom-software-development`
  3. *Local Consultations in Chengalpattu & Chennai:* Book an English or Tamil consultation by appointment or online. Link: `https://tnwebz.com/contact`
  4. *Explore Recent Website Builds:* Photography, fitness and e-commerce case studies in our portfolio. Link: `https://tnwebz.com/portfolio`
- **Review Request Link:** `https://g.page/r/CdB2s_eGsEFiEBM/review` (Baseline: `5.0/5` across `6` reviews on `2026-12-29`).

---

## 5. Competitor & External Authority Findings
**Publicly observed Chengalpattu/Chennai competitors (no fabricated metrics):**
- **Web & Local SEO:** *Arudhra Innovations*, *Creators Web India*, *Wepzite*, *Vels Technologies* (Urapakkam), *VIYANWEB & CV World* (Maraimalai Nagar / Mahindra World City).
- **Custom & Billing Software:** *Softcare Application Pvt Ltd* (Chengalpattu POS/billing/clinic), *Techax Labs* (full-stack/cloud dashboards), *Mojo Software Solutions*.
- **TNWebz Differentiation:** Transparent published website pricing (`₹7,499`–`₹29,999+`), unified React/Next.js + custom software capabilities, dedicated Chengalpattu + OMR + Chennai coverage, and verified project case studies.

**External Authority Priorities (Owner-Authorized Only):**
- LinkedIn Company Page (`linkedin.com/company/tnwebz/`), Bing Places, Apple Business Connect, GitHub (`NITHISH0728`), Clutch, GoodFirms, Justdial, Sulekha, Behance. Consistent NAP: `TNWebz | +91 8608113558 | https://tnwebz.com`.

---

## 6. AI Search Visibility & Analytics Verification
- **Monitoring Tracker:** Created [search-visibility-tracker.csv](reports/search-visibility-tracker.csv) preserving the historical baseline (`11` clicks, `150` impressions, `7.33%` CTR, `~9` pos, `11/47` indexed).
- **10 AI Search Monitoring Queries (all currently Unverified pre-deployment):** Chengalpattu web developers, affordable Chennai websites, under ₹10,000 websites, Tamil Nadu custom billing software, offline billing software, Chennai e-commerce developers, TNWebz services, TNWebz founder (`Nithish S S`), TNWebz pricing, Guduvancheri web developers.
- **Analytics (`src/lib/analytics.ts`, `src/components/analytics/ga4-scripts.tsx`):** Zero duplicate tracking; `cookie_domain` scoped to `tnwebz.com`; no PII transmitted; requires `NEXT_PUBLIC_GA4_MEASUREMENT_ID` in production env.

---

## 7. Final Master Checklist (Phases 1–11 & 18 Audit Sections)

| Area | Status | Notes |
|---|---|---|
| Phase 1 — Technical SEO, robots, sitemap, canonicals, `seo-audit.mjs` | **Locally completed** | 0 errors, 0 warnings across 54 URLs |
| Phase 2 — Homepage SEO, keyword map, Hero, Services, Trust, FAQ | **Locally completed** | 10-viewport QA passed (0 overflow) |
| Phase 3 — AEO, `/faq`, 5 decision-making comparison tables | **Locally completed** | 100% FAQ HTML/JSON-LD parity |
| Phase 4 — GEO, confirmed policies, unified `@id` entities, `/llms.txt` | **Locally completed** | `llms.txt` HTTP 200 |
| Phase 5 — 8 Service pages, `/services`, dynamic Firestore pricing sync | **Locally completed** | Mock price test passed; `5m` ISR |
| Phase 6 — `/locations` & 22 location pages (incl. `/locations/omr`) | **Locally completed** | 22/22 HTTP 200; overlap watch noted |
| Phase 7 — `/portfolio` & 7 `/work/[id]` case studies | **Locally completed** | Pending assets for Nestovilla/Magilchi/Amul |
| Phase 8 — `/about`, `/contact`, Founder (`Nithish S S`), 6 Google reviews | **Locally completed** | `Person` schema linked; 0 `AggregateRating` |
| Phase 9 — `/pricing`, `/blog`, 4 published guides, `content-roadmap.md` | **Locally completed** | Invalid/draft slugs return HTTP 404 |
| Phase 10 — Lab CWV (`LCP 72–972ms`, `CLS 0`), GA4 event tracking | **Locally completed** | Needs `NEXT_PUBLIC_GA4_MEASUREMENT_ID` |
| Phase 11 — IndexNow dry-run (`54` URLs), `search-visibility-tracker.csv` | **Locally completed** | Live host still on pre-deploy build |
| 18 Original Audit Sections (Production Host, GSC, Bing, GBP, CrUX, AI Citations) | **Requires owner action / External access / Monitoring required** | Deploy branch → run live audits → submit sitemaps & monitor |
