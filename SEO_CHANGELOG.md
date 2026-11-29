# SEO changelog

- **2026-11-29 (Session 1)**: Opened local optimization branch `codex/seo-brain` and created persistent `ai-brain/` intelligence, `scripts/seo_audit.py`, and core studio pages (`/about`, `/contact`, `/faq`, `/portfolio`).
- **2026-11-29 (Session 2)**:
  - `src/app/robots.ts`: Removed `/_next/` from `disallow` so search engines and AI crawlers (Googlebot, Bingbot, OAI-SearchBot, PerplexityBot, Claude-SearchBot) can fetch static JS/CSS and `/_next/image` assets.
  - `src/app/sitemap.ts`: Added `/about`, `/contact`, `/faq`, and `/portfolio` to `sitemap.xml` and replaced dynamic `new Date()` with a stable `lastModified` timestamp (`2026-11-29T00:00:00.000Z`).
  - `src/app/page.tsx` & `src/app/layout.tsx`: Resolved duplicate `<title>` between `/` and `/locations/chennai`; aligned homepage & default metadata, Open Graph, and JSON-LD (`Organization`, `WebSite`, `ProfessionalService`) with Chengalpattu district + Chennai and Website, Mobile App, and Custom Software Development.
  - `src/lib/seo-utils.ts`: Added `"Custom Software Development"` to `generateLocalServiceSchema` `serviceType`.
  - `src/lib/location-data.ts` & `src/lib/seo-config.ts`: Added 4 distinct high-priority Chengalpattu & OMR corridor location pages (`/locations/singaperumal-koil`, `/locations/kelambakkam`, `/locations/urapakkam`, `/locations/siruseri`) with unique local context, business types, nearby links, and FAQs.
  - Fixed all 7 remaining ESLint errors (`src/app/locations/[city]/page.tsx`, `src/lib/AdminContext.tsx`, `src/components/ui/carousel.tsx`, `src/components/ui/cloudinary-upload.tsx`, `src/components/ui/firebase-upload.tsx`, `src/components/sections/admin-project-modal.tsx`).
