export interface ClientProject {
  id: string;
  title: string;
  description: string;
  websiteName: string;
  websiteUrl: string;
  websiteDescription: string;
  image: string; // Front Image (cover card thumbnail)
  insideImage?: string; // Inside Image (detail page hero preview)
  screenshots: { src: string; alt: string; ratio: number }[];
  isCustom?: boolean;
  category?: string;
  industry?: string;
  serviceSlugs?: string[];
  createdAt?: number;
}

export const clients: ClientProject[] = [
  {
    id: "photo-studio",
    title: "Sathya Photography Studio",
    industry: "Photography",
    category: "Website Development",
    serviceSlugs: ["website-development"],
    description:
      "A photography portfolio that brings studio galleries and booking information together.",
    websiteName: "Sathya Photography Studio",
    websiteUrl: "https://photography-phi-three.vercel.app",
    websiteDescription:
      "High-end photography portfolio with dynamic galleries, smooth cinematic transitions, and an integrated booking system.",
    image: "/c1.png",
    screenshots: [
      { src: "/c1.png", alt: "Sathya Photography Studio website preview", ratio: 16 / 9 },
    ],
  },
  {
    id: "gprs-photography",
    title: "GPRS PHOTOGRAPHIC STUDIO",
    industry: "Photography & Cinematography",
    category: "Website Development",
    serviceSlugs: ["website-development"],
    description:
      "A premier photography & cinematography studio specializing in candid wedding stories, portraits, and cinematic films.",
    websiteName: "GPRS PHOTOGRAPHIC STUDIO",
    websiteUrl: "https://www.gprsphotography.com/",
    websiteDescription:
      "Professional photography and cinematography studio capturing timeless moments, wedding stories, and creative editorial portraits.",
    image: "/c (1).png",
    screenshots: [
      { src: "/c (1).png", alt: "GPRS photography website with a couple’s outdoor portrait", ratio: 1 },
    ],
  },
  {
    id: "dino-gym",
    title: "Dino Gym — Fitness Website",
    industry: "Fitness & Gym",
    category: "Website Development",
    serviceSlugs: ["website-development", "business-website-development"],
    description:
      "A fitness website that connects prospective members to training information and an enquiry form.",
    websiteName: "Dino Gym",
    websiteUrl: "https://dinogym-sepia.vercel.app/",
    websiteDescription:
      "A fitness website with training information, social updates and a membership enquiry form.",
    image: "/g (1).png",
    screenshots: [
      { src: "/g (1).png", alt: "Dino Gym website with training enquiry links", ratio: 3 / 4 },
      { src: "/g (5).png", alt: "Dino Gym social updates section", ratio: 3 / 4 },
      { src: "/g (6).png", alt: "Dino Gym membership enquiry section", ratio: 3 / 4 },
      { src: "/g (7).png", alt: "Dino Gym visitor contact form", ratio: 3 / 4 },
    ],
  },
  {
    id: "subha-modeling-studio",
    title: "Subha Modeling Studio",
    industry: "Fashion & Modeling",
    category: "Business Website Development",
    serviceSlugs: ["business-website-development"],
    description:
      "A premier fashion & modeling studio portfolio showcasing creative talent, editorial shoots, and professional management.",
    websiteName: "Subha Modeling Studio",
    websiteUrl: "https://subhamodelingstudio.tnwebz.com",
    websiteDescription:
      "High-end fashion modeling studio website featuring model portfolios, editorial showcases, casting inquiries, and shoot bookings.",
    image: "/sub.jpg",
    screenshots: [
      { src: "/sub.jpg", alt: "Subha Modeling Studio homepage hero", ratio: 16 / 9 },
    ],
  },
  {
    id: "armburst-gym",
    title: "ARMBURST Gym — Fitness Center",
    industry: "Fitness & Gym",
    category: "Business Website Development",
    serviceSlugs: ["business-website-development"],
    description:
      "A fitness centre website presenting training programmes, facilities and membership enquiries.",
    websiteName: "ARMBURST Gym",
    websiteUrl: "https://armburstgym.tnwebz.com",
    websiteDescription:
      "Modern fitness center website showcasing state-of-the-art facilities, specialized training programs, expert coaches, and membership details.",
    image: "/e (1).png",
    screenshots: [
      { src: "/e (1).png", alt: "ARMBURST Gym homepage hero", ratio: 16 / 9 },
    ],
  },
  {
    id: "dry-fruits-nuts",
    title: "Dry Fruits & Nuts — E-Commerce",
    industry: "Food & Retail",
    category: "E-commerce Development",
    serviceSlugs: ["ecommerce-development"],
    description:
      "An online dry-fruit shop with a product catalogue, product detail pages and checkout.",
    websiteName: "Dry Fruits & Nuts",
    websiteUrl: "https://nuts-green.vercel.app/",
    websiteDescription:
      "Artisan dry-fruit marketplace with curated product displays, nutritional info cards, and a frictionless checkout experience.",
    image: "/n (1).png",
    screenshots: [
      { src: "/n (1).png", alt: "Dry Fruits & Nuts storefront with product categories", ratio: 3 / 4 },
      { src: "/n (2).png", alt: "Walnuts and dates in the product catalogue", ratio: 3 / 4 },
      { src: "/n (6).png", alt: "Chia seeds product page with price and quantity selector", ratio: 16 / 9 },
      { src: "/n (5).png", alt: "Shopping basket with checkout options", ratio: 3 / 4 },
      { src: "/n (3).png", alt: "Delivery details form for an order", ratio: 3 / 4 },
    ],
  },
  {
    id: "lights-up-candles",
    title: "Light's Up Candles",
    industry: "Home Decor & Retail",
    category: "E-commerce Development",
    serviceSlugs: ["ecommerce-development"],
    description:
      "An elegant handcrafted candle shop featuring artisan scented candles, custom gift sets, and serene lifestyle collections.",
    websiteName: "Light's Up Candles",
    websiteUrl: "https://candles-beige.vercel.app",
    websiteDescription:
      "Artisan candles storefront showcasing premium hand-poured candles, scent notes, aesthetic decor collections, and easy online ordering.",
    image: "/lit.png",
    screenshots: [
      { src: "/lit.png", alt: "Light's Up Candles storefront", ratio: 3 / 4 },
      { src: "/c (2).png", alt: "Candle studio story and product details", ratio: 16 / 9 },
      { src: "/c (3).png", alt: "Aromatic and gift candle collections", ratio: 16 / 9 },
      { src: "/c (4).png", alt: "Candle product catalogue with add-to-cart options", ratio: 16 / 9 },
      { src: "/c (5).png", alt: "Candle order basket and delivery form", ratio: 16 / 9 },
    ],
  },
];
