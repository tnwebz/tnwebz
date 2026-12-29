// src/app/sitemap.ts
import { MetadataRoute } from "next";
import { locations } from "@/lib/location-data";
import { clients } from "@/lib/data";
import { services } from "@/lib/services-data";
import { getPublishedArticles } from "@/lib/blog-data";

// Verified last meaningful content update dates per route/group.
// Static routes without an updated edit retain their last verified Git commit date (2026-11-29).
const PHASE1_UPDATE = new Date("2026-12-29T00:00:00.000Z");
const BASELINE_DATE = new Date("2026-11-29T00:00:00.000Z");

const SERVICE_UPDATED_DATES: Record<string, Date> = {
  "website-development": PHASE1_UPDATE,
  "business-website-development": PHASE1_UPDATE,
  "ecommerce-development": PHASE1_UPDATE,
  "mobile-app-development": PHASE1_UPDATE,
  "web-application-development": PHASE1_UPDATE,
  "custom-software-development": PHASE1_UPDATE,
  "website-redesign": PHASE1_UPDATE,
  "website-maintenance": PHASE1_UPDATE,
};

const LOCATION_UPDATED_DATES: Record<string, Date> = {
  omr: PHASE1_UPDATE,
  chennai: PHASE1_UPDATE,
  chengalpattu: PHASE1_UPDATE,
  tambaram: PHASE1_UPDATE,
  "singaperumal-koil": PHASE1_UPDATE,
  "maraimalai-nagar": PHASE1_UPDATE,
  guduvancheri: PHASE1_UPDATE,
  urapakkam: PHASE1_UPDATE,
  vandalur: PHASE1_UPDATE,
  kelambakkam: PHASE1_UPDATE,
  siruseri: PHASE1_UPDATE,
  mahabalipuram: PHASE1_UPDATE,
  sriperumbudur: PHASE1_UPDATE,
  kanchipuram: PHASE1_UPDATE,
  chromepet: PHASE1_UPDATE,
  pallavaram: PHASE1_UPDATE,
  avadi: PHASE1_UPDATE,
  guindy: PHASE1_UPDATE,
  "guindy-industrial-estate": PHASE1_UPDATE,
  "guindy-national-park": PHASE1_UPDATE,
  "tambaram-west": PHASE1_UPDATE,
  "tambaram-sanatorium": PHASE1_UPDATE,
};

const WORK_UPDATED_DATES: Record<string, Date> = {
  "photo-studio": PHASE1_UPDATE,
  "gprs-photography": PHASE1_UPDATE,
  "dino-gym": PHASE1_UPDATE,
  "subha-modeling-studio": PHASE1_UPDATE,
  "armburst-gym": PHASE1_UPDATE,
  "dry-fruits-nuts": PHASE1_UPDATE,
  "lights-up-candles": PHASE1_UPDATE,
};

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://tnwebz.com";

  // 1. Static Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/services`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/locations`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/portfolio`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/faq`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/pricing`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: PHASE1_UPDATE,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: BASELINE_DATE,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      lastModified: BASELINE_DATE,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/refund-policy`,
      lastModified: BASELINE_DATE,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/payment-terms`,
      lastModified: BASELINE_DATE,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  // 2. Service Routes
  const serviceRoutes: MetadataRoute.Sitemap = services.map((service) => ({
    url: `${baseUrl}/services/${service.slug}`,
    lastModified: SERVICE_UPDATED_DATES[service.slug] ?? BASELINE_DATE,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  // 3. Dynamic Location Routes
  const locationRoutes: MetadataRoute.Sitemap = locations.map((loc) => ({
    url: `${baseUrl}/locations/${loc.slug}`,
    lastModified: LOCATION_UPDATED_DATES[loc.slug] ?? BASELINE_DATE,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // 4. Portfolio/Work Routes
  const portfolioRoutes: MetadataRoute.Sitemap = clients.map((client) => ({
    url: `${baseUrl}/work/${client.id}`,
    lastModified: WORK_UPDATED_DATES[client.id] ?? BASELINE_DATE,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // 5. Published Blog/Guide Routes
  const blogRoutes: MetadataRoute.Sitemap = getPublishedArticles().map((article) => ({
    url: `${baseUrl}/blog/${article.slug}`,
    lastModified: new Date(`${article.updatedAt}T00:00:00.000Z`),
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  return [
    ...staticRoutes,
    ...serviceRoutes,
    ...locationRoutes,
    ...portfolioRoutes,
    ...blogRoutes,
  ];
}
