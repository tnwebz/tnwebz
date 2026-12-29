// src/lib/case-studies.ts
// Verified, factual case study supplements for the 7 published TNWebz portfolio projects.
// Only describes verified functionality visible in project assets and metadata.
// No fabricated client revenue, conversion figures, timelines, or testimonials.

export interface CaseStudySupplement {
  id: string;
  projectType: "Portfolio Website" | "Business Website" | "E-commerce Website";
  linkStatus: "Live client domain" | "Studio subdomain" | "Preview deployment";
  objective: string;
  approach: string;
  features: string[];
  relatedServiceSlugs: string[];
  relatedProjectIds: string[];
  faqs: { question: string; answer: string }[];
}

export const CASE_STUDIES: Record<string, CaseStudySupplement> = {
  "photo-studio": {
    id: "photo-studio",
    projectType: "Portfolio Website",
    linkStatus: "Preview deployment",
    objective:
      "Give prospective photography clients a single mobile-friendly destination to browse studio galleries and enquire about bookings.",
    approach:
      "Organized the layout around high-resolution visual galleries with clear navigation from portfolio viewing directly to studio enquiry options.",
    features: [
      "Photography portfolio and gallery showcase",
      "Service presentation for studio shoots",
      "Direct customer enquiry and booking pathway",
      "Responsive layout for mobile and desktop browsing",
    ],
    relatedServiceSlugs: ["website-development", "business-website-development"],
    relatedProjectIds: ["gprs-photography", "subha-modeling-studio"],
    faqs: [
      {
        question: "What type of website was built for Sathya Photography Studio?",
        answer:
          "A responsive photography portfolio website combining curated studio galleries with booking and enquiry information.",
      },
      {
        question: "Can TNWebz build a similar photography website in Chengalpattu or Chennai?",
        answer:
          "Yes. We build custom photography and creative studio portfolios starting from our published website packages, with remote or by-appointment consultations in Chengalpattu and Chennai.",
      },
    ],
  },
  "gprs-photography": {
    id: "gprs-photography",
    projectType: "Portfolio Website",
    linkStatus: "Live client domain",
    objective:
      "Present candid wedding photography, portraits and cinematography work in a clean visual storytelling format that encourages enquiries.",
    approach:
      "Structured the site to keep focus on imagery with clear categorization across photography and cinematography services and straightforward contact pathways.",
    features: [
      "Wedding and portrait gallery presentation",
      "Cinematography and studio service highlights",
      "Mobile-first image viewing layout",
      "Direct enquiry and contact integration",
    ],
    relatedServiceSlugs: ["website-development", "business-website-development"],
    relatedProjectIds: ["photo-studio", "subha-modeling-studio"],
    faqs: [
      {
        question: "What does the GPRS Photographic Studio website showcase?",
        answer:
          "It presents wedding photography, creative portraits and cinematography work alongside studio service details and enquiry links.",
      },
      {
        question: "Is this photography website linked to a live domain?",
        answer:
          "Yes, this project is deployed on the client's live domain (gprsphotography.com).",
      },
    ],
  },
  "dino-gym": {
    id: "dino-gym",
    projectType: "Business Website",
    linkStatus: "Preview deployment",
    objective:
      "Connect prospective gym members with training details, social updates and a clear membership enquiry form.",
    approach:
      "Built a concise, scannable fitness site emphasizing training information and direct mobile-friendly enquiry capture.",
    features: [
      "Training programme overview and highlights",
      "Social updates section for community visibility",
      "Membership enquiry and visitor contact forms",
      "Responsive layout tailored for smartphone visitors",
    ],
    relatedServiceSlugs: ["website-development", "business-website-development"],
    relatedProjectIds: ["armburst-gym"],
    faqs: [
      {
        question: "What features are included in the Dino Gym website?",
        answer:
          "Training information, a social updates section, membership enquiry section and a visitor contact form across responsive layouts.",
      },
      {
        question: "Can TNWebz build a similar gym website for a fitness centre?",
        answer:
          "Yes. We design fitness and gym websites with programme details, facilities and direct membership enquiry forms.",
      },
    ],
  },
  "subha-modeling-studio": {
    id: "subha-modeling-studio",
    projectType: "Business Website",
    linkStatus: "Studio subdomain",
    objective:
      "Showcase modeling talent, editorial shoots and studio services with a clear pathway for casting and booking enquiries.",
    approach:
      "Prioritized clean editorial hierarchy and visual presentation so agencies and clients can review portfolios effortlessly on desktop and mobile.",
    features: [
      "Fashion and modeling portfolio presentation",
      "Editorial shoot showcase layout",
      "Casting and booking enquiry pathway",
      "Responsive visual grid across screen sizes",
    ],
    relatedServiceSlugs: ["business-website-development", "website-development"],
    relatedProjectIds: ["photo-studio", "gprs-photography"],
    faqs: [
      {
        question: "What type of project is Subha Modeling Studio?",
        answer:
          "A fashion and modeling studio website presenting talent portfolios, editorial showcases and casting enquiry pathways.",
      },
      {
        question: "Does TNWebz build portfolio websites for creative studios?",
        answer:
          "Yes. We develop custom business and portfolio websites for photography, fashion and creative studios across Chengalpattu and Chennai.",
      },
    ],
  },
  "armburst-gym": {
    id: "armburst-gym",
    projectType: "Business Website",
    linkStatus: "Studio subdomain",
    objective:
      "Present gym facilities, training programmes and membership enquiry details in a bold, brand-aligned fitness website.",
    approach:
      "Designed a strong hero visual paired with structured sections for training programmes, coaching details and membership enquiries.",
    features: [
      "Fitness centre facilities and branding hero",
      "Training programmes and services showcase",
      "Membership enquiry call-to-action",
      "Mobile-responsive browsing experience",
    ],
    relatedServiceSlugs: ["business-website-development", "website-development"],
    relatedProjectIds: ["dino-gym"],
    faqs: [
      {
        question: "How does the ARMBURST Gym website support member enquiries?",
        answer:
          "It presents facilities, training programmes and direct membership enquiry pathways in a responsive layout.",
      },
      {
        question: "Can TNWebz customize a fitness website for my gym's branding?",
        answer:
          "Yes. Every business website is customized around your brand colors, imagery, training offerings and enquiry workflow.",
      },
    ],
  },
  "dry-fruits-nuts": {
    id: "dry-fruits-nuts",
    projectType: "E-commerce Website",
    linkStatus: "Preview deployment",
    objective:
      "Provide an online dry-fruit storefront where shoppers can browse categories, inspect product details, manage a basket and enter delivery details.",
    approach:
      "Built a clear product-discovery flow from category browsing to product detail pages, shopping basket and checkout delivery form.",
    features: [
      "Storefront with categorized product catalogue",
      "Product detail pages with price and quantity selectors",
      "Shopping basket and checkout summary",
      "Delivery details order form",
    ],
    relatedServiceSlugs: ["ecommerce-development", "website-development"],
    relatedProjectIds: ["lights-up-candles"],
    faqs: [
      {
        question: "What e-commerce features are demonstrated in Dry Fruits & Nuts?",
        answer:
          "A categorized storefront, product detail views with quantity selection, a shopping basket and a delivery details checkout form.",
      },
      {
        question: "Is Dry Fruits & Nuts the same project as Magilchi Nuts?",
        answer:
          "No. Dry Fruits & Nuts is a separate retail e-commerce website showcase in our public portfolio.",
      },
    ],
  },
  "lights-up-candles": {
    id: "lights-up-candles",
    projectType: "E-commerce Website",
    linkStatus: "Preview deployment",
    objective:
      "Showcase artisan hand-poured candle collections with studio storytelling, product discovery and a smooth basket-to-order flow.",
    approach:
      "Balanced editorial brand storytelling with structured product collections, add-to-cart controls and a clean delivery form.",
    features: [
      "Artisan candle storefront and brand story section",
      "Aromatic and gift candle collection browsing",
      "Product catalogue with add-to-cart controls",
      "Order basket and delivery details form",
    ],
    relatedServiceSlugs: ["ecommerce-development", "website-development"],
    relatedProjectIds: ["dry-fruits-nuts"],
    faqs: [
      {
        question: "What can shoppers do on the Light's Up Candles website?",
        answer:
          "Shoppers can explore the studio story, browse aromatic and gift candle collections, add products to the basket and complete a delivery form.",
      },
      {
        question: "Can TNWebz build a similar artisan product online store?",
        answer:
          "Yes. Our e-commerce development service builds mobile-first online stores for D2C and artisan retail brands, quoted based on catalogue and integration scope.",
      },
    ],
  },
};
