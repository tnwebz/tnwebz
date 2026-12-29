import { Metadata } from "next";
import { HeroSection } from "@/components/sections/hero-section";
import { AboutSection } from "@/components/sections/about-section";
import { ServicesOverviewSection } from "@/components/sections/services-overview-section";
import { WorksSection } from "@/components/sections/works-section";
import {
  WhyChooseSection,
  IndustriesSection,
  TechnologiesSection,
  ProcessSection,
} from "@/components/sections/home-trust-sections";
import { PricingSection } from "@/components/sections/pricing-section";
import { PricingComparison } from "@/components/sections/pricing-comparison";
import { CustomerReviewsSection } from "@/components/sections/customer-reviews-section";
import {
  StudioCredibilitySection,
  ServiceAreasSection,
  HomeFaqSection,
  buildHomeFaqs,
} from "@/components/sections/home-local-faq-section";
import { ChatSection } from "@/components/sections/chat-section";
import { ContactSection } from "@/components/sections/contact-section";
import { ReferralSection } from "@/components/sections/referral-section";
import { Loader } from "@/components/ui/loader";
import { formatINR } from "@/lib/pricing-config";
import { getLivePricingTiers, getTierById } from "@/lib/pricing-server";
import { FOUNDER_PERSON_SCHEMA } from "@/lib/credibility-data";
import { generateFAQSchema } from "@/lib/seo-utils";

export async function generateMetadata(): Promise<Metadata> {
  const tiers = await getLivePricingTiers();
  const starterFormatted = formatINR(getTierById(tiers, "starter").price);
  const description = `TNWebz provides website, mobile app, e-commerce and custom software development services in Chengalpattu and Chennai. Website packages start from ${starterFormatted}.`;

  return {
    title: {
      absolute:
        "Website, App & Software Development in Chengalpattu and Chennai | TNWebz",
    },
    description,
    alternates: {
      canonical: "https://tnwebz.com",
    },
    openGraph: {
      title:
        "Website, App & Software Development in Chengalpattu and Chennai | TNWebz",
      description,
      url: "https://tnwebz.com",
      siteName: "TNWebz",
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title:
        "Website, App & Software Development in Chengalpattu and Chennai | TNWebz",
      description,
    },
  };
}

// JSON-LD structured data for the homepage (unified entity IDs)
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://tnwebz.com/#organization",
  name: "TNWebz",
  alternateName: "TN Webz",
  url: "https://tnwebz.com",
  logo: "https://tnwebz.com/icon.svg",
  founder: { "@id": "https://tnwebz.com/#founder" },
  description:
    "Website, mobile app, and custom software development studio serving Chengalpattu district and Chennai, Tamil Nadu.",
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+91-8608113558",
    contactType: "customer service",
    email: "tnwebzz@gmail.com",
    availableLanguage: ["English", "Tamil"],
  },
  sameAs: [
    "https://www.instagram.com/tnwebz",
    "https://www.linkedin.com/company/tnwebz/",
    "https://www.youtube.com/@TNWebz",
  ],
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://tnwebz.com/#website",
  name: "TNWebz",
  alternateName: "TN Webz",
  url: "https://tnwebz.com",
  publisher: { "@id": "https://tnwebz.com/#organization" },
  description:
    "Website, mobile app, and custom software development studio serving Chengalpattu district and Chennai, Tamil Nadu.",
};

const professionalServiceSchema = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": "https://tnwebz.com/#business",
  name: "TNWebz",
  url: "https://tnwebz.com",
  parentOrganization: { "@id": "https://tnwebz.com/#organization" },
  telephone: "+91-8608113558",
  email: "tnwebzz@gmail.com",
  description:
    "Website, mobile app, and custom software development studio serving businesses across Chengalpattu district, Maraimalai Nagar, Guduvanchery, Singaperumal Koil, Tambaram, OMR, and Chennai.",
  areaServed: [
    { "@type": "City", name: "Chengalpattu" },
    { "@type": "City", name: "Singaperumal Koil" },
    { "@type": "City", name: "Maraimalai Nagar" },
    { "@type": "City", name: "Guduvancheri" },
    { "@type": "City", name: "Urapakkam" },
    { "@type": "City", name: "Vandalur" },
    { "@type": "City", name: "Tambaram" },
    { "@type": "City", name: "Kelambakkam" },
    { "@type": "City", name: "Siruseri" },
    { "@type": "City", name: "OMR, Chennai" },
    { "@type": "City", name: "Mahabalipuram" },
    { "@type": "City", name: "Chennai" },
    { "@type": "City", name: "Guindy" },
    { "@type": "City", name: "Chromepet" },
    { "@type": "City", name: "Pallavaram" },
    { "@type": "City", name: "Sriperumbudur" },
    { "@type": "City", name: "Kanchipuram" },
    { "@type": "City", name: "Avadi" },
  ],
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
  address: {
    "@type": "PostalAddress",
    addressRegion: "Tamil Nadu",
    addressCountry: "IN",
  },
};

export default async function Home() {
  const tiers = await getLivePricingTiers();
  const homeFaqs = buildHomeFaqs(tiers);
  const faqSchema = generateFAQSchema(homeFaqs);

  const dynamicProfessionalServiceSchema = {
    ...professionalServiceSchema,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "TNWebz Website Development Packages",
      itemListElement: tiers.map((tier) => ({
        "@type": "Offer",
        name: `${tier.name} Website Package`,
        description: tier.description,
        price: tier.price,
        priceCurrency: "INR",
        url: "https://tnwebz.com/#pricing",
      })),
    },
  };

  return (
    <main>
      {/* Structured Data — invisible to users */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            organizationSchema,
            websiteSchema,
            dynamicProfessionalServiceSchema,
            FOUNDER_PERSON_SCHEMA,
            faqSchema,
          ]).replace(/</g, "\\u003c"),
        }}
      />
      <Loader />
      <HeroSection />
      <AboutSection />
      <ServicesOverviewSection />
      <WorksSection />
      <WhyChooseSection />
      <IndustriesSection />
      <TechnologiesSection />
      <ProcessSection />
      <PricingSection initialTiers={tiers} />
      <PricingComparison tiers={tiers} />
      <CustomerReviewsSection />
      <StudioCredibilitySection />
      <ServiceAreasSection />
      <HomeFaqSection faqs={homeFaqs} />
      <ChatSection />
      <ContactSection />
      <ReferralSection />
    </main>
  );
}
