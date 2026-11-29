# Next actions

1. **Owner-confirmed business facts & external accounts**: Confirm physical office/service-area eligibility for Google Business Profile, verify Google Search Console & Bing Webmaster Tools ownership on `https://tnwebz.com`, and configure GA4/privacy-safe lead event tracking.
2. **Production deployment (with owner approval)**: Deploy `codex/seo-brain` changes to `https://tnwebz.com`, then run `py scripts/seo_audit.py https://tnwebz.com` against the live host and submit `https://tnwebz.com/sitemap.xml` in Search Console & Bing Webmaster Tools.
3. **Browser & Core Web Vitals QA**: Enable Chrome remote debugging (or run Lighthouse/DevTools manually) to inspect mobile/desktop visual layout and optimize `<img>` elements to `next/image` where appropriate for LCP.
4. **Content & E-E-A-T refinement**: Review `src/lib/data.ts` portfolio descriptions with the owner to ensure all project outcomes are substantiated, and expand `sathyastudio.tnwebz.com` subdomain canonical/linking strategy if needed.
