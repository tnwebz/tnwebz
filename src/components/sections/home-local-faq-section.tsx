import Link from "next/link";
import Image from "next/image";
import { ArrowRight, MapPin } from "lucide-react";
import { ProjectFaqs } from "@/components/sections/project-faqs";
import { FOUNDER_PROFILE } from "@/lib/credibility-data";
import {
  PRICING_TIERS,
  formatINR,
  type PricingTier,
} from "@/lib/pricing-config";

const FEATURED_LOCATIONS = [
  {
    name: "Chengalpattu",
    slug: "chengalpattu",
    note: "Primary district hub for local businesses, institutions and custom software.",
  },
  {
    name: "Chennai",
    slug: "chennai",
    note: "Websites, e-commerce platforms and mobile apps across Chennai.",
  },
  {
    name: "OMR, Chennai",
    slug: "omr",
    note: "Startups, SaaS products, IT firms and workflow automation along OMR.",
  },
  {
    name: "Maraimalai Nagar",
    slug: "maraimalai-nagar",
    note: "Industrial suppliers, service providers and local business websites.",
  },
  {
    name: "Guduvancheri",
    slug: "guduvancheri",
    note: "Retail, healthcare and fast-growing GST Road businesses.",
  },
  {
    name: "Tambaram",
    slug: "tambaram",
    note: "Commercial websites, redesigns and e-commerce stores.",
  },
  {
    name: "Singaperumal Koil",
    slug: "singaperumal-koil",
    note: "B2B websites and software near Mahindra World City.",
  },
  {
    name: "Urapakkam",
    slug: "urapakkam",
    note: "Campus-adjacent services, retail and Kattankulathur businesses.",
  },
  {
    name: "Vandalur",
    slug: "vandalur",
    note: "Business websites and enquiry platforms along the Vandalur corridor.",
  },
  {
    name: "Kelambakkam",
    slug: "kelambakkam",
    note: "Clinics, schools, real estate and Thiruporur businesses.",
  },
  {
    name: "Siruseri",
    slug: "siruseri",
    note: "Next.js web apps and corporate websites near SIPCOT IT Park.",
  },
  {
    name: "Mahabalipuram",
    slug: "mahabalipuram",
    note: "Hospitality, tourism and local service websites.",
  },
] as const;

export function StudioCredibilitySection() {
  return (
    <section
      aria-labelledby="credibility-heading"
      className="bg-[#f5f5f3] px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto grid max-w-[90rem] gap-10 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-14">
        <div className="relative h-48 w-48 sm:h-56 sm:w-56 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm shrink-0">
          <Image
            src={FOUNDER_PROFILE.photo}
            alt={FOUNDER_PROFILE.photoAlt}
            fill
            sizes="224px"
            className="object-cover object-top"
          />
        </div>
        <div className="space-y-4 max-w-2xl">
          <p className="text-sm font-medium uppercase tracking-wider text-zinc-600">
            Founder &amp; Studio
          </p>
          <h2
            id="credibility-heading"
            className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl"
          >
            {FOUNDER_PROFILE.name} — {FOUNDER_PROFILE.designation}
          </h2>
          <p className="text-base leading-relaxed text-zinc-700">
            {FOUNDER_PROFILE.shortBio}
          </p>
          <p className="text-sm text-zinc-600">
            {FOUNDER_PROFILE.education}.
          </p>
          <div className="flex flex-wrap items-center gap-5 pt-2 text-sm font-medium">
            <Link
              href="/about#founder"
              className="inline-flex items-center gap-1.5 text-zinc-950 underline underline-offset-4 hover:text-zinc-600"
            >
              Full founder profile
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <a
              href={FOUNDER_PROFILE.links.portfolio}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-700 underline underline-offset-4 hover:text-zinc-950"
            >
              Portfolio
            </a>
            <a
              href={FOUNDER_PROFILE.links.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-700 underline underline-offset-4 hover:text-zinc-950"
            >
              LinkedIn
            </a>
            <a
              href={FOUNDER_PROFILE.links.github}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-700 underline underline-offset-4 hover:text-zinc-950"
            >
              GitHub
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ServiceAreasSection() {
  return (
    <section
      aria-labelledby="service-areas-heading"
      className="bg-white px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-[90rem]">
        <div className="mb-12 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-600">
              Local Service Areas
            </p>
            <h2
              id="service-areas-heading"
              className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl lg:text-5xl"
            >
              Serving Businesses Across Chengalpattu and Chennai
            </h2>
            <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
              We provide remote and local project consultations for businesses across Chengalpattu district, OMR and Chennai. Select an area to explore tailored local services.
            </p>
          </div>

          <Link
            href="/locations"
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-medium text-zinc-900 transition-colors hover:border-zinc-950"
          >
            View All Service Areas
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED_LOCATIONS.map((loc) => (
            <Link
              key={loc.slug}
              href={`/locations/${loc.slug}`}
              className="group rounded-xl border border-zinc-200/80 bg-[#f5f5f3]/50 p-5 transition-colors hover:border-zinc-400 hover:bg-white"
            >
              <div className="flex items-center gap-2">
                <MapPin aria-hidden="true" className="h-4 w-4 text-zinc-700" />
                <h3 className="text-base font-medium text-zinc-950 group-hover:text-zinc-700">
                  {loc.name}
                </h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {loc.note}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function buildHomeFaqs(
  tiers: readonly PricingTier[] = PRICING_TIERS
): { question: string; answer: string }[] {
  const starter = formatINR((tiers[0] ?? PRICING_TIERS[0]).price);
  const pro = formatINR((tiers[1] ?? PRICING_TIERS[1]).price);
  const ent = formatINR((tiers[2] ?? PRICING_TIERS[2]).price);

  return [
    {
      question: "What services does TNWebz provide?",
      answer:
        "TNWebz provides website development, business website development, e-commerce development, mobile app development, web application development, custom software development, website redesign and website maintenance.",
    },
    {
      question: "How much does website development cost at TNWebz?",
      answer: `TNWebz one-time website development packages are Starter at ${starter}, Professional at ${pro}, and Enterprise starting from ${ent}. Final cost depends on requirements, features, integrations and project scope.`,
    },
  {
    question: "Does TNWebz provide website development in Chengalpattu and Chennai?",
    answer:
      "Yes. TNWebz serves businesses across Chengalpattu district, including Maraimalai Nagar, Guduvancheri, Singaperumal Koil, Urapakkam, Vandalur, Kelambakkam and Siruseri, as well as Tambaram, OMR and Chennai. In-person consultation is available by appointment in Chengalpattu and Chennai.",
  },
  {
    question: "How long does it take to develop a website?",
    answer:
      "Timelines depend on the number of pages, content readiness, custom design revisions, integrations and testing scope. Share your target launch date during discovery so TNWebz can provide a realistic schedule.",
  },
  {
    question: "Does TNWebz develop mobile applications?",
    answer:
      "Yes. TNWebz develops custom Android and iOS mobile applications designed around customer workflows and business operations, quoted based on platform scope and required features.",
  },
  {
    question: "Can TNWebz develop custom business software?",
    answer:
      "Yes. TNWebz builds custom web-based business software including billing tools, inventory management systems, internal dashboards and workflow automation tailored to your operations.",
  },
  {
    question: "Can TNWebz redesign an existing website?",
    answer:
      "Yes. Our website redesign service modernizes outdated layouts to improve usability, mobile responsiveness, loading performance and search engine crawlability while preserving useful existing content.",
  },
  {
    question: "Does TNWebz provide website maintenance?",
    answer:
      "Yes. TNWebz offers ongoing website maintenance and technical support options based on agreed project requirements, including content updates and technical upkeep.",
  },
  {
    question: "Will my website work on mobile devices?",
    answer:
      "Yes. Every TNWebz website is built with responsive layouts and tested across mobile, tablet and desktop screen sizes.",
  },
  {
    question: "How can I request a project quotation?",
    answer:
      "Call +91 8608113558, email tnwebzz@gmail.com, message TNWebz on WhatsApp, or use the project enquiry form on the homepage with your goals, required features and service area.",
  },
  {
    question: "Can I see previous TNWebz projects?",
    answer:
      "Yes. Visit the TNWebz portfolio to browse completed photography, fitness and online retail websites with live previews and project summaries.",
  },
  {
    question: "Does TNWebz provide consultations in Tamil?",
    answer:
      "Yes. TNWebz provides project consultations and customer communication in both English and Tamil.",
  },
  ];
}

export const HOME_FAQS = buildHomeFaqs();

export function HomeFaqSection({
  faqs = HOME_FAQS,
}: {
  faqs?: { question: string; answer: string }[];
} = {}) {
  return (
    <section
      id="faq"
      aria-labelledby="home-faq-heading"
      className="bg-[#f5f5f3] px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-600">
              FAQ
            </p>
            <h2
              id="home-faq-heading"
              className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl"
            >
              Frequently Asked Questions
            </h2>
          </div>
          <Link
            href="/faq"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-600"
          >
            View All FAQs
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <ProjectFaqs faqs={faqs} />
      </div>
    </section>
  );
}
