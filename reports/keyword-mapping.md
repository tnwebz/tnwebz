# TNWebz Keyword-to-Page Mapping

**Date:** 2026-12-29  
**Website:** https://tnwebz.com  
**Baseline Data (GSC, filtered 3-month TNWebz property):** 11 clicks, 150 impressions, 7.33% CTR, ~9 average position, 11/47 initially indexed URLs (0/8 service pages indexed prior to Phase 1).  
**Note:** No third-party search volumes or keyword difficulty scores are invented; all priorities reflect business relevance and observed intent.

---

## Primary Keyword-to-Page Matrix

| Keyword / Cluster | Search Intent | Primary Target URL | Supporting Pages | Overlap / Cannibalization Risk | Action / Content Guidance |
|---|---|---|---|---|---|
| TNWebz, TNWebz website development | Brand / Navigational | `/` | `/about`, `/contact`, `/portfolio` | Low | Clear brand entity schema (`#organization`, `#website`, `#business`). |
| Website, app & software development in Chengalpattu and Chennai | Commercial / Local Brand | `/` | `/services`, `/locations/chengalpattu`, `/locations/chennai` | Medium — keep `/` broad across all services + both markets | Homepage covers full studio scope; service & location pages go deep. |
| Website development company in Chengalpattu | Commercial / Local | `/locations/chengalpattu` | `/`, `/services/website-development` | Medium — differentiate title & H1 | Localize industries, GST Road corridor & Chengalpattu FAQs. |
| Website development company in Chennai | Commercial / Local | `/locations/chennai` | `/`, `/services/website-development` | Medium — resolved duplicate title in Phase 1 | Focus on Chennai commercial corridors & suburbs. |
| Website & app development in OMR | Commercial / Local | `/locations/omr` | `/locations/siruseri`, `/locations/kelambakkam` | Low — distinct OMR corridor content | Emphasize startups, SaaS, IT firms, and automation along OMR. |
| Website development services | Commercial | `/services/website-development` | `/services`, `/` | Low | Detailed process, benefits, FAQs, and related web projects. |
| Business website development | Commercial | `/services/business-website-development` | `/services`, `/work/armburst-gym`, `/work/subha-modeling-studio` | Low | Highlight lead capture, corporate credibility, and ₹7,499 Starter tier. |
| E-commerce website development | Commercial | `/services/ecommerce-development` | `/work/dry-fruits-nuts`, `/work/lights-up-candles` | Low | Catalogs, carts, payment integration, order flows. |
| Mobile app development | Commercial | `/services/mobile-app-development` | `/services/web-application-development`, `/services/custom-software-development` | Low | Honest Android/iOS scope without fake portfolio attribution. |
| Web application development | Commercial | `/services/web-application-development` | `/services/custom-software-development` | Low | Dashboards, customer portals, browser-based workflows. |
| Custom software development | Commercial | `/services/custom-software-development` | `/services/web-application-development`, `/locations/singaperumal-koil` | Low | Billing, inventory, automation, and internal business tools. |
| Website redesign services | Commercial | `/services/website-redesign` | `/services/website-development`, `/services/website-maintenance` | Low | Modernizing UX, responsiveness, speed, and SEO foundations. |
| Website maintenance & support | Commercial | `/services/website-maintenance` | `/services/website-redesign` | Low | Updates, monitoring, and ongoing technical support. |
| Website development under ₹10,000 / ₹7,499 website package / Affordable websites starting at ₹7,499 | Commercial / Price | `/#pricing` & `/services/business-website-development` | `/faq`, `/locations/chennai` | Low | Synchronized via `src/lib/pricing-config.ts`; no outdated `₹3,999`/`₹4,000` hits. |
| Website development in Singaperumal Koil / Mahindra World City | Local | `/locations/singaperumal-koil` | `/locations/chengalpattu`, `/locations/maraimalai-nagar` | Low | Industrial SEZ suppliers, logistics, B2B RFQ workflows. |
| Website development in Kelambakkam / Thiruporur | Local | `/locations/kelambakkam` | `/locations/siruseri`, `/locations/vandalur` | Low | Clinics, education, real estate, local services. |
| Website development in Urapakkam / Kattankulathur | Local | `/locations/urapakkam` | `/locations/guduvancheri`, `/locations/vandalur` | Low | Campus-adjacent services, retail, fitness/studios. |
| Website development in Siruseri / Navalur | Local | `/locations/siruseri` | `/locations/omr`, `/locations/kelambakkam` | Low | SIPCOT IT Park, B2B/SaaS/Next.js web apps. |
| Website project portfolio / web design examples | Commercial Investigation | `/portfolio` | `/work/[id]`, `/#portfolio` | Low | Showcase genuine verified photography, fitness, and retail builds. |
| Website development FAQs / how to start a website project | Informational (AEO) | `/faq` | `/#faq` | Low | Direct, server-rendered answers paired with `FAQPage` JSON-LD. |

---

## Cannibalization Guardrails
- **Homepage (`/`)**: Represents the **entire studio** (all 4 core lines: websites, apps, e-commerce, custom software) across Chengalpattu & Chennai.
- **Service pages (`/services/[slug]`)**: Own **single-service commercial queries** with deep scope, process, tech, and FAQs.
- **Location pages (`/locations/[slug]`)**: Own **city/corridor-specific queries** with distinct local industries and nearby links.
- **Portfolio pages (`/work/[id]`)**: Own **project proof** and link reciprocally to their matching services.
