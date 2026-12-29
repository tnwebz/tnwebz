// src/lib/blog-data.ts
// Maintainable typed article store for TNWebz /blog and /blog/[slug].
// Only status === "published" articles are rendered publicly or included in sitemap.xml.
// Pricing tokens (₹7,499 / ₹14,999 / ₹29,999) are synchronized dynamically via applyPricingTokens().

export interface BlogSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface BlogArticle {
  slug: string;
  status: "published" | "draft";
  title: string;
  metaTitle: string;
  description: string;
  category:
    | "Pricing & Business Guides"
    | "Custom Software"
    | "Website Development"
    | "E-commerce"
    | "Mobile Applications"
    | "Technology & Development";
  directAnswer: string;
  publishedAt: string; // YYYY-MM-DD
  updatedAt: string; // YYYY-MM-DD
  readTime: string;
  sections: BlogSection[];
  faqs: { question: string; answer: string }[];
  relatedServiceSlugs: string[];
  relatedArticleSlugs: string[];
  relatedLocationSlugs?: string[];
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "website-development-cost-chennai-chengalpattu",
    status: "published",
    title: "How Much Does Website Development Cost in Chennai and Chengalpattu?",
    metaTitle: "Website Development Cost in Chennai & Chengalpattu",
    description:
      "Compare TNWebz website development packages starting from ₹7,499 (Starter), ₹14,999 (Professional) and ₹29,999 (Enterprise) for businesses in Chennai and Chengalpattu.",
    category: "Pricing & Business Guides",
    directAnswer:
      "TNWebz one-time website development packages in Chennai and Chengalpattu start at ₹7,499 (Starter), ₹14,999 (Professional) and starting from ₹29,999 (Enterprise). Custom e-commerce stores, web apps and mobile applications are quoted individually based on features and integrations.",
    publishedAt: "2026-12-29",
    updatedAt: "2026-12-29",
    readTime: "5 min read",
    sections: [
      {
        id: "package-overview",
        heading: "Published TNWebz Website Packages",
        paragraphs: [
          "Businesses in Chengalpattu district and Chennai often compare package transparency before requesting a quotation. The table below reflects TNWebz's active one-time website packages.",
        ],
        table: {
          headers: ["Package", "One-Time Price", "Best Fit", "Source Code Handover"],
          rows: [
            ["Starter", "₹7,499", "Small businesses & personal brands starting online", "Not included"],
            ["Professional", "₹14,999", "Growing businesses needing animations & priority support", "Included"],
            ["Enterprise", "Starting from ₹29,999", "Larger platforms needing multi-user functionality", "Included"],
          ],
        },
      },
      {
        id: "cost-factors",
        heading: "What Determines Your Final Website Quotation?",
        paragraphs: [
          "Two websites with the same page count can require very different engineering effort. The main cost drivers for Chennai and Chengalpattu businesses are:",
        ],
        bullets: [
          "Website type — informational business site, portfolio, e-commerce catalogue or custom web application.",
          "Content readiness — whether text copy, service details and photography are already prepared.",
          "Interactive functionality — booking enquiries, payment gateways, admin panels or multi-user logins.",
          "Design & animation scope — custom visual layouts and motion polish.",
          "Maintenance & support — ongoing content updates, dependency checks and technical care.",
        ],
      },
      {
        id: "renewals-consultations",
        heading: "Domain, Hosting Renewals & Local Consultations",
        paragraphs: [
          "Under TNWebz packages offering domain and hosting benefits, domain and hosting renewals are covered for life. Confirm any third-party API or paid plugin subscriptions separately in your written quotation.",
          "Remote consultations are available in English and Tamil across all service areas. In-person consultation is available by appointment in Chengalpattu and Chennai.",
        ],
      },
      {
        id: "choosing-package",
        heading: "How to Choose Between Starter, Professional and Enterprise",
        paragraphs: [
          "Choose Starter if you need a clean, responsive, SEO-friendly online presence at a clear entry price. Choose Professional when you want advanced animations, priority support and source code handover. Choose Enterprise when your project requires multiple-user functionality or custom architecture.",
        ],
      },
    ],
    faqs: [
      {
        question: "What is the starting price for website development in Chennai and Chengalpattu?",
        answer:
          "TNWebz Starter website packages begin at ₹7,499 one-time, Professional is ₹14,999 one-time, and Enterprise starts from ₹29,999.",
      },
      {
        question: "Are domain and hosting renewal fees charged every year?",
        answer:
          "Domain and hosting renewals are covered for life under TNWebz packages offering those benefits.",
      },
      {
        question: "Do Chennai and Chengalpattu customers pay different prices?",
        answer:
          "No. TNWebz uses the same transparent published website package prices across both Chengalpattu district and Chennai.",
      },
    ],
    relatedServiceSlugs: [
      "website-development",
      "business-website-development",
      "ecommerce-development",
    ],
    relatedArticleSlugs: [
      "starter-business-website-package-guide",
      "custom-billing-software-cost-guide",
    ],
    relatedLocationSlugs: ["chennai", "chengalpattu", "omr"],
  },
  {
    slug: "starter-business-website-package-guide",
    status: "published",
    title: "What Is Included in a ₹7,499 Business Website?",
    metaTitle: "What Is Included in a ₹7,499 Business Website?",
    description:
      "Detailed breakdown of the TNWebz Starter website package at ₹7,499: customized UI, responsive layout, SEO foundation, lifetime renewals, and when to upgrade.",
    category: "Pricing & Business Guides",
    directAnswer:
      "The TNWebz Starter package (₹7,499 one-time) includes customized UI design, a responsive mobile-friendly layout, SEO-friendly development, and lifetime domain and hosting renewals under eligible package benefits. Source code handover is not included in Starter—it is included in Professional (₹14,999) and Enterprise (starting from ₹29,999).",
    publishedAt: "2026-12-29",
    updatedAt: "2026-12-29",
    readTime: "4 min read",
    sections: [
      {
        id: "starter-features",
        heading: "What You Receive in the Starter Package",
        paragraphs: [
          "The Starter tier is built for small businesses, local service providers and personal brands that need a credible, search-friendly website without unnecessary complexity.",
        ],
        bullets: [
          "Customized UI shaped around your business brand and services.",
          "Responsive layout tested across mobile phones, tablets and desktop screens.",
          "SEO-friendly foundation with semantic headings, metadata and crawlable HTML.",
          "Domain and hosting renewals covered for life under package benefits.",
        ],
      },
      {
        id: "source-code-policy",
        heading: "Source Code Handover Policy",
        paragraphs: [
          "Under TNWebz's confirmed policy, source code handover is included only in the Professional (₹14,999) and Enterprise (starting from ₹29,999) packages. If internal developers or future repository transfer are important to you, choose Professional or Enterprise from the start.",
        ],
      },
      {
        id: "when-to-upgrade",
        heading: "Starter vs Professional vs Enterprise",
        paragraphs: [
          "Upgrade to Professional when you need advanced animations, priority support and source code handover. Request an Enterprise or custom quotation when you need multi-user dashboards, online payment workflows, e-commerce checkout or custom business software.",
        ],
        table: {
          headers: ["Feature", "Starter (₹7,499)", "Professional (₹14,999)"],
          rows: [
            ["Customized UI & Responsive Layout", "Included", "Included"],
            ["SEO-Friendly Development", "Included", "Included"],
            ["Lifetime Domain & Hosting Renewals", "Included", "Included"],
            ["Advanced Animations", "Not included", "Included"],
            ["Priority Support", "Not included", "Included"],
            ["Source Code Handover", "Not included", "Included"],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "Does the ₹7,499 Starter website include source code handover?",
        answer:
          "No. Source code handover is included only in the Professional (₹14,999) and Enterprise (starting from ₹29,999) packages.",
      },
      {
        question: "Can I upgrade from Starter if my business needs custom software later?",
        answer:
          "Yes. Contact TNWebz with your new requirements to scope an upgrade or custom web application.",
      },
    ],
    relatedServiceSlugs: [
      "business-website-development",
      "website-development",
      "website-maintenance",
    ],
    relatedArticleSlugs: ["website-development-cost-chennai-chengalpattu"],
    relatedLocationSlugs: ["chengalpattu", "chennai"],
  },
  {
    slug: "custom-billing-software-cost-guide",
    status: "published",
    title: "How Much Does Custom Billing Software Cost?",
    metaTitle: "How Much Does Custom Billing Software Cost?",
    description:
      "Understand the real cost factors behind custom billing and inventory software: invoicing, stock tracking, user roles, reporting, offline needs and hardware.",
    category: "Custom Software",
    directAnswer:
      "Custom billing software does not have a single fixed price—it is quoted after scoping your invoicing rules, inventory integration, user roles, reporting requirements, offline behavior and hardware compatibility. TNWebz prepares a project-specific estimate after reviewing one real workflow.",
    publishedAt: "2026-12-29",
    updatedAt: "2026-12-29",
    readTime: "5 min read",
    sections: [
      {
        id: "core-drivers",
        heading: "Key Cost Factors in Custom Billing Software",
        paragraphs: [
          "Off-the-shelf billing apps charge recurring fees for standardized screens. Custom billing software focuses the budget on the exact rules and handoffs your business uses every day.",
        ],
        bullets: [
          "Invoicing rules — GST/tax breakdowns, discounts, credit notes, returns and invoice formats.",
          "Inventory integration — automatic stock deduction, batch tracking, supplier purchases and low-stock alerts.",
          "User roles & permissions — separate access for cashiers, store managers, accountants and owners.",
          "Reporting & exports — daily sales summaries, pending balances and spreadsheet exports.",
          "Offline & hardware requirements — local data persistence, Android tablet layouts or thermal receipt printing.",
        ],
      },
      {
        id: "offline-hardware",
        heading: "Offline Capability & Thermal Printer Considerations",
        paragraphs: [
          "Whether offline billing and specific thermal printers are supported depends directly on individual project requirements, operating system and printer interface (USB, Bluetooth or LAN). Hardware compatibility should be confirmed and tested during scoping before finalizing the build.",
        ],
      },
      {
        id: "scoping-steps",
        heading: "How to Get an Accurate Software Estimate",
        paragraphs: [
          "Bring one sample invoice (with private customer details removed), list the staff roles who will use the system and note any existing spreadsheets or devices you plan to keep. That single walkthrough lets TNWebz separate essential launch features from optional phase-two enhancements.",
        ],
      },
    ],
    faqs: [
      {
        question: "Why isn't custom billing software priced the same as a Starter website?",
        answer:
          "A Starter website (₹7,499) is designed for public information and enquiries. Custom billing software requires database design, business rules, role-based access, testing and workflow integrations that are quoted individually.",
      },
      {
        question: "Can custom billing software connect to inventory tracking?",
        answer:
          "Yes. Billing and inventory integration can be scoped together so invoices update stock levels accurately.",
      },
    ],
    relatedServiceSlugs: [
      "custom-software-development",
      "web-application-development",
    ],
    relatedArticleSlugs: [
      "how-offline-billing-software-works",
      "website-development-cost-chennai-chengalpattu",
    ],
    relatedLocationSlugs: ["chengalpattu", "singaperumal-koil", "maraimalai-nagar"],
  },
  {
    slug: "how-offline-billing-software-works",
    status: "published",
    title: "How Offline Billing Software Works Without Internet",
    metaTitle: "How Offline Billing Software Works Without Internet",
    description:
      "A practical guide to how offline-capable billing software stores transactions locally, syncs data when internet returns, handles backups and prints receipts.",
    category: "Custom Software",
    directAnswer:
      "Offline-capable billing software stores product catalogs and new bills locally on the device (using local databases or browser storage such as IndexedDB), prints receipts over local connections, and synchronizes queued transactions with a central server when internet connectivity returns.",
    publishedAt: "2026-12-29",
    updatedAt: "2026-12-29",
    readTime: "5 min read",
    sections: [
      {
        id: "architecture-overview",
        heading: "How Local Storage & Synchronization Work",
        paragraphs: [
          "Not every offline billing system uses the same architecture. The general engineering pattern separates day-to-day billing from internet availability so counters do not stall during network drops.",
        ],
        bullets: [
          "Local product cache — prices, item codes and tax rules are saved on the device so lookup is instant.",
          "Local transaction queue — each bill created offline is written to local storage with a unique identifier and timestamp.",
          "Background synchronization — when connectivity returns, queued bills upload to the cloud database in order.",
          "Conflict handling — systems must decide how to reconcile simultaneous stock edits across multiple counters.",
        ],
      },
      {
        id: "devices-printers",
        heading: "Android Tablets, Laptops & Thermal Receipt Printers",
        paragraphs: [
          "Web-based apps running on laptops or Android tablets can support offline queues via Progressive Web App (PWA) caching, while native or desktop-wrapped apps can access local SQLite databases and USB/Bluetooth receipt printers more directly.",
          "Because printer drivers and Bluetooth protocols vary by model, offline billing and thermal printer hardware compatibility depend on individual project requirements and must be validated against the target hardware.",
        ],
      },
      {
        id: "backups-reliability",
        heading: "Data Backup & Reliability Considerations",
        paragraphs: [
          "Local-only storage carries device-loss risk if a tablet or laptop fails before syncing. Production offline billing designs should pair local queuing with scheduled cloud synchronization once online, clear sync-status indicators for staff and documented backup routines.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do all offline billing systems use the same technology?",
        answer:
          "No. Architecture varies between desktop/local-database apps, native Android apps and browser-based PWAs depending on hardware, printer interfaces and multi-counter requirements.",
      },
      {
        question: "Can TNWebz build offline billing software with thermal printer support?",
        answer:
          "Offline billing and thermal printer hardware compatibility depend on project requirements and target hardware models, which are confirmed during scoping.",
      },
    ],
    relatedServiceSlugs: [
      "custom-software-development",
      "web-application-development",
      "mobile-app-development",
    ],
    relatedArticleSlugs: ["custom-billing-software-cost-guide"],
    relatedLocationSlugs: ["chengalpattu", "maraimalai-nagar"],
  },
];

export function getPublishedArticles(): BlogArticle[] {
  return BLOG_ARTICLES.filter((a) => a.status === "published");
}

export function getArticleBySlug(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug && a.status === "published");
}
