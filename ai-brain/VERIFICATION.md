  # Verification log

  - **2026-11-29 (Baseline)**: `npm.cmd run lint` exited 1 with 24 errors and 60 warnings. `git status --short --branch` showed a clean main before isolation.
  - **2026-11-29 (Session 2 — Pre-Deployment Final Verification on port 3015)**:
    - **Build (`npm run build`)**: exited 0; 54 manifest routes generated (`47` public HTML pages + `2` Next.js internal error routes `/_global-error`, `/_not-found` + `5` non-HTML metadata/crawl routes `/apple-icon.png`, `/favicon.ico`, `/icon.svg`, `/robots.txt`, `/sitemap.xml`).
    - **Lint (`npm run lint`)**: exited 0; 0 errors, 51 pre-existing warnings (`@next/next/no-img-element` and unused icon imports in policy/admin files).
    - **SEO Audit (`py scripts/seo_audit.py http://127.0.0.1:3015 --build-manifest .next/prerender-manifest.json`)**: exited 0; audited all 47 public HTML pages, 1,991 distinct internal links per source, 40 same-origin assets, 111 JSON-LD nodes, **0 issue(s)**.
    - **Headless Chrome QA (`browser_qa.mjs` on port 3015)**: Tested `/`, `/services/custom-software-development`, `/locations/chengalpattu`, `/locations/singaperumal-koil`, `/faq`, `/contact`, `/about`, `/portfolio` at both Desktop (`1440×900`) and Mobile (`390×844`):
      - **0 horizontal overflow** on all 16 viewport/route checks (`scrollWidth <= innerWidth`).
      - **0 console errors**, **0 uncaught JS exceptions**, **0 failed same-origin network requests**.
      - Single nonempty `<h1>` on every tested route; valid `tel:` and WhatsApp (`wa.me`) links; homepage contact form rendered (`13` inputs, `1` submit button) without submitting; FAQ `<details>` toggle verified (`faqToggled: true`) on `/faq`, `/services/custom-software-development`, `/locations/chengalpattu`, and `/locations/singaperumal-koil`.
      - Local TTFB 3–148 ms; DOMContentLoaded 10–587 ms; full load 19–815 ms (local `next start`).
      - Note: Below-the-fold lazy images (`/lit.png`, `simple-icons` SVGs) reported `naturalWidth === 0` prior to scroll; `public/lit.png` verified present on disk and all 40 same-origin assets passed `HEAD` checks in `seo_audit.py`.
    - **Live/Account Checks**: Google Search Console, Bing Webmaster Tools, Google Analytics, Google Business Profile, and live `https://tnwebz.com` indexing remain pending owner authorization and deployment.
