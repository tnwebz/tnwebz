import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PricingSection } from "@/components/sections/pricing-section";
import { PricingComparison } from "@/components/sections/pricing-comparison";
import { ProjectFaqs } from "@/components/sections/project-faqs";
import { formatINR } from "@/lib/pricing-config";
import { getLivePricingTiers, getTierById } from "@/lib/pricing-server";
import {
  generateBreadcrumbSchema,
  generateFAQSchema,
} from "@/lib/seo-utils";

export async function generateMetadata(): Promise<Metadata> {
  const tiers = await getLivePricingTiers();
  const starter = formatINR(getTierById(tiers, "starter").price);
  const pro = formatINR(getTierById(tiers, "professional").price);
  const ent = formatINR(getTierById(tiers, "enterprise").price);
  const description = `Transparent TNWebz website development packages: Starter (${starter}), Professional (${pro}) and Enterprise (starting from ${ent}). Lifetime domain & hosting renewals under eligible packages.`;

  return {
    title: "Website Development Pricing & Packages",
    description,
    alternates: { canonical: "https://tnwebz.com/pricing" },
    openGraph: {
      title: "Website Development Pricing & Packages | TNWebz",
      description,
      url: "https://tnwebz.com/pricing",
      siteName: "TNWebz",
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: "Website Development Pricing & Packages | TNWebz",
      description,
    },
  };
}

export default async function PricingPage() {
  const tiers = await getLivePricingTiers();
  const starter = formatINR(getTierById(tiers, "starter").price);
  const pro = formatINR(getTierById(tiers, "professional").price);
  const ent = formatINR(getTierById(tiers, "enterprise").price);

  const pricingFaqs = [
    {
      question: "What are the current TNWebz website package prices?",
      answer: `Starter is ${starter} one-time, Professional is ${pro} one-time, and Enterprise starts from ${ent}. Mobile apps, e-commerce stores and custom software are quoted separately based on requirements.`,
    },
    {
      question: "Which packages include source code handover?",
      answer:
        "Source code handover is included only in Professional and Enterprise packages (not Starter).",
    },
    {
      question: "Are domain and hosting renewals covered?",
      answer:
        "Yes. Domain and hosting renewals are covered for life under TNWebz packages offering these benefits.",
    },
    {
      question: "Can I discuss pricing in person before deciding?",
      answer:
        "Yes. In-person consultation is available by appointment in Chengalpattu and Chennai, and remote consultations are available in English and Tamil.",
    },
  ];

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "TNWebz Website Development Pricing",
      url: "https://tnwebz.com/pricing",
      isPartOf: { "@id": "https://tnwebz.com/#website" },
      mainEntity: {
        "@type": "OfferCatalog",
        name: "TNWebz Website Development Packages",
        itemListElement: tiers.map((tier) => ({
          "@type": "Offer",
          name: `${tier.name} Website Package`,
          description: tier.description,
          price: tier.price,
          priceCurrency: "INR",
          url: "https://tnwebz.com/pricing",
        })),
      },
    },
    generateBreadcrumbSchema([
      { name: "Home", url: "https://tnwebz.com" },
      { name: "Pricing", url: "https://tnwebz.com/pricing" },
    ]),
    generateFAQSchema(pricingFaqs),
  ];

  return (
    <main className="min-h-screen bg-[#f5f5f3]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schemas).replace(/</g, "\\u003c"),
        }}
      />

      {/* Breadcrumb & Intro */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-28 md:pt-36 pb-8">
        <nav aria-label="Breadcrumb" className="text-sm text-zinc-500 mb-8">
          <ol className="flex items-center gap-2">
            <li>
              <Link href="/" className="hover:text-zinc-900">Home</Link>
            </li>
            <li aria-hidden="true" className="text-zinc-300">/</li>
            <li className="text-zinc-900 font-medium">Pricing</li>
          </ol>
        </nav>

        <p className="text-zinc-600 text-sm font-medium uppercase tracking-wider mb-4">
          Pricing &amp; Packages
        </p>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-medium text-zinc-950 tracking-tight max-w-3xl">
          Website Development Pricing
        </h1>
        <p className="mt-4 max-w-2xl text-base sm:text-lg text-zinc-600 leading-relaxed">
          Transparent one-time website packages for businesses in Chengalpattu, Chennai and across Tamil Nadu. Custom apps, e-commerce platforms and business software are quoted individually based on scope.
        </p>
      </div>

      {/* Live Pricing Cards & Comparison Table */}
      <PricingSection initialTiers={tiers} />
      <PricingComparison tiers={tiers} />

      {/* Custom Quotations & Confirmed Policies */}
      <section className="max-w-5xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/70">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-7">
            <h2 className="text-xl font-medium text-zinc-950 mb-3">
              When You Need a Custom Quotation
            </h2>
            <p className="text-sm leading-relaxed text-zinc-600">
              Mobile applications, e-commerce stores with complex inventory/payment rules, and custom billing or automation software are not fixed-price website packages. We scope your exact workflow before sending a written estimate.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm font-medium underline underline-offset-4">
              <Link href="/services/ecommerce-development">E-commerce</Link>
              <Link href="/services/mobile-app-development">Mobile apps</Link>
              <Link href="/services/custom-software-development">Custom software</Link>
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-7">
            <h2 className="text-xl font-medium text-zinc-950 mb-3">
              Confirmed Package Policies
            </h2>
            <ul className="list-disc space-y-2 pl-5 text-sm text-zinc-600">
              <li>Source code handover is included only in Professional and Enterprise packages.</li>
              <li>Domain and hosting renewals are covered for life under packages offering those benefits.</li>
              <li>In-person consultation is available by appointment in Chengalpattu and Chennai.</li>
              <li>Offline billing and thermal printer compatibility depends on project requirements.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Pricing FAQs */}
      <section className="max-w-4xl mx-auto px-4 sm:px-8 py-14 border-t border-zinc-200/70">
        <h2 className="text-2xl font-medium text-zinc-950 mb-6">
          Pricing FAQs
        </h2>
        <ProjectFaqs faqs={pricingFaqs} />
        <div className="mt-8 flex flex-wrap items-center gap-5 text-sm font-medium underline underline-offset-4">
          <Link href="/blog/website-development-cost-chennai-chengalpattu">
            Website cost guide <ArrowRight aria-hidden="true" className="inline h-3.5 w-3.5" />
          </Link>
          <Link href="/blog/starter-business-website-package-guide">
            What is included in Starter?
          </Link>
          <Link href="/payment-terms">Payment Terms</Link>
          <Link href="/contact">Request an estimate</Link>
        </div>
      </section>
    </main>
  );
}
