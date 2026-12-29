// src/lib/seo-utils.ts
// SEO utility functions for TNWebz

import { SITE_CONFIG } from "./seo-config";
import type { Metadata } from "next";

export function pageMetadata(title: string, description: string, path: string): Metadata {
  const url = `${SITE_CONFIG.url}${path}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: SITE_CONFIG.name, locale: SITE_CONFIG.locale, type: "website" }, twitter: { card: "summary_large_image", title, description } };
}

/**
 * Generate BreadcrumbList JSON-LD structured data
 */
export function generateBreadcrumbSchema(
  items: { name: string; url: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * Generate FAQPage JSON-LD structured data
 */
export function generateFAQSchema(
  faqs: { question: string; answer: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

/**
 * Generate Service JSON-LD structured data
 */
export function generateServiceSchema(service: {
  name: string;
  description: string;
  url: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    url: service.url,
    provider: {
      "@type": "ProfessionalService",
      "@id": `${SITE_CONFIG.url}/#business`,
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
      telephone: SITE_CONFIG.phone,
      email: SITE_CONFIG.email,
    },
    areaServed: [
      { "@type": "City", name: "Chengalpattu" },
      { "@type": "City", name: "Chennai" },
      { "@type": "State", name: "Tamil Nadu" },
    ],
  };
}

/**
 * Generate ProfessionalService JSON-LD for location pages
 */
export function generateLocalServiceSchema(location: {
  cityName: string;
  slug: string;
  description: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${SITE_CONFIG.url}/#business`,
    name: SITE_CONFIG.name,
    url: `${SITE_CONFIG.url}/locations/${location.slug}`,
    telephone: SITE_CONFIG.phone,
    email: SITE_CONFIG.email,
    description: location.description,
    areaServed: {
      "@type": "City",
      name: location.cityName,
    },
    address: {
      "@type": "PostalAddress",
      addressRegion: "Tamil Nadu",
      addressCountry: "IN",
    },
    serviceType: [
      "Website Development",
      "Business Website Development",
      "E-commerce Website Development",
      "Web Application Development",
      "Mobile App Development",
      "Custom Software Development",
      "Website Redesign",
      "Website Maintenance",
    ],
  };
}

/**
 * Generate CreativeWork JSON-LD for portfolio pages
 */
export function generateCreativeWorkSchema(project: {
  name: string;
  description: string;
  url: string;
  projectUrl: string;
  image: string;
  genre?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.name,
    description: project.description,
    url: project.url,
    image: project.image,
    ...(project.genre ? { genre: project.genre } : {}),
    creator: {
      "@type": "Organization",
      "@id": `${SITE_CONFIG.url}/#organization`,
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
    },
  };
}
