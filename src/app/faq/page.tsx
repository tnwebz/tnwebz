import Link from "next/link";
import { StudioPage } from "@/components/studio-page";
import { ProjectFaqs } from "@/components/sections/project-faqs";
import { PricingComparison } from "@/components/sections/pricing-comparison";
import {
  WebsiteVsAppComparison,
  BusinessVsEcommerceComparison,
  CustomVsSubscriptionComparison,
  RedesignVsNewComparison,
} from "@/components/sections/aeo-comparisons";
import { generateBreadcrumbSchema, generateFAQSchema, pageMetadata } from "@/lib/seo-utils";
import { formatINR, type PricingTier } from "@/lib/pricing-config";
import { getLivePricingTiers, getTierById } from "@/lib/pricing-server";

export async function generateMetadata() {
  const tiers = await getLivePricingTiers();
  const starter = formatINR(getTierById(tiers, "starter").price);
  return pageMetadata(
    "Website, App and Software Project FAQs",
    `Direct answers on website costs (from ${starter}), mobile apps, custom software, timelines, Tamil consultations, and project comparisons from TNWebz.`,
    "/faq",
  );
}

function buildFaqQuestions(tiers: readonly PricingTier[]) {
  const starter = formatINR(getTierById(tiers, "starter").price);
  const pro = formatINR(getTierById(tiers, "professional").price);
  const ent = formatINR(getTierById(tiers, "enterprise").price);

  return [
    {
      question: "How much does website development cost at TNWebz?",
      answer: `TNWebz published one-time website packages are Starter at ${starter}, Professional at ${pro}, and Enterprise starting from ${ent}. Final pricing depends on required pages, features, integrations and scope.`,
    },
  {
    question: "What is included in each website package?",
    answer: "All three packages include customized UI design, responsive mobile layouts and SEO-friendly development. Professional adds advanced animations and priority support, and Enterprise adds multiple-user functionality and industrial-grade architecture. See the package comparison table below.",
  },
  {
    question: "How long does website development take?",
    answer: "Delivery time depends on page count, content readiness, design review cycles, integrations and testing scope. Share your target launch date during discovery so TNWebz can agree a realistic schedule before build begins.",
  },
  {
    question: "Are domains, hosting and renewal charges included?",
    answer: "Yes. Domain and hosting renewals are covered for life under TNWebz packages offering these benefits.",
  },
  {
    question: "Can customers receive source code or update their website themselves?",
    answer: "Source code handover is included in the Professional and Enterprise packages only (not Starter). Content-editing workflows such as an admin panel can also be scoped during project planning.",
  },
  {
    question: "Should I start with a website, a mobile app or custom software?",
    answer: "A website suits public information, search discovery and enquiries. A mobile app fits repeat usage that relies on phone features or push notifications. Custom software is worth discussing when staff need shared records, business rules or workflow automation.",
  },
  {
    question: "What determines mobile app development costs?",
    answer: "Mobile app pricing is quoted per project and depends on target platforms (Android, iOS or both), screen count, user roles, backend/API integrations, payment flows and store publishing requirements.",
  },
  {
    question: "How does app store publishing and maintenance work?",
    answer: "After device testing, TNWebz assists with preparing and submitting builds to the relevant app stores using the customer's developer accounts. Ongoing maintenance covers OS compatibility updates, bug fixes and store requirement changes.",
  },
  {
    question: "What determines custom software pricing?",
    answer: "Custom software costs depend on the number of workflows, user roles, exception paths, integrations, reporting needs and any data migration. Share one sample workflow during scoping for an accurate estimate.",
  },
  {
    question: "Can billing software integrate with inventory or work with tablets and thermal printers?",
    answer: "Yes, billing and inventory integration can be scoped together in custom software. Offline billing and thermal printer hardware compatibility depend on project requirements and are confirmed during scoping.",
  },
  {
    question: "Which areas does TNWebz serve, and are Tamil or in-person consultations available?",
    answer: "TNWebz serves Chengalpattu district, OMR, Tambaram and Chennai. Consultations are available in English and Tamil via phone (+91 8608113558), WhatsApp or email (tnwebzz@gmail.com). In-person consultation is available by appointment in Chengalpattu and Chennai.",
  },
    {
      question: "Can I see examples before enquiring?",
      answer: "Yes. The TNWebz portfolio features completed photography, fitness and online retail websites with live previews and project summaries.",
    },
  ];
}

export default async function FaqPage() {
  const tiers = await getLivePricingTiers();
  const questions = buildFaqQuestions(tiers);
  const faqJsonLd = [
    generateFAQSchema(questions),
    generateBreadcrumbSchema([
      { name: "Home", url: "https://tnwebz.com" },
      { name: "FAQ", url: "https://tnwebz.com/faq" },
    ]),
  ];

  return (
    <StudioPage label="FAQ" title="Questions about starting a development project" intro="Direct answers about package pricing, timelines, mobile apps, custom software and choosing the right build with TNWebz.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
      <ProjectFaqs faqs={questions} />

      <div className="mt-14 border-t border-zinc-200 pt-10">
        <PricingComparison tiers={tiers} />
        <WebsiteVsAppComparison tiers={tiers} />
        <BusinessVsEcommerceComparison />
        <CustomVsSubscriptionComparison />
        <RedesignVsNewComparison />
      </div>

      <nav aria-label="Project resources" className="mt-10 flex flex-wrap gap-5 underline underline-offset-4">
        <Link href="/services">Compare services</Link>
        <Link href="/portfolio">Browse the portfolio</Link>
        <Link href="/locations">Find your service area</Link>
        <Link href="/contact">Ask a project question</Link>
      </nav>
    </StudioPage>
  );
}
