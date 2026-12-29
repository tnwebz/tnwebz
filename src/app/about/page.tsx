import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { StudioPage } from "@/components/studio-page";
import { clients } from "@/lib/data";
import { SITE_CONFIG } from "@/lib/seo-config";
import { FOUNDER_PROFILE, FOUNDER_PERSON_SCHEMA } from "@/lib/credibility-data";
import { formatINR } from "@/lib/pricing-config";
import { getLivePricingTiers, getTierById } from "@/lib/pricing-server";
import { generateBreadcrumbSchema, pageMetadata } from "@/lib/seo-utils";

export const metadata = pageMetadata(
  "About the TNWebz Development Studio",
  "Meet TNWebz, a website, mobile app and custom software development studio serving Chengalpattu district and Chennai. Review our process, verified projects and policies.",
  "/about",
);

const aboutSchema = [
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "About TNWebz",
    url: "https://tnwebz.com/about",
    isPartOf: { "@id": "https://tnwebz.com/#website" },
    about: { "@id": "https://tnwebz.com/#organization" },
  },
  FOUNDER_PERSON_SCHEMA,
  generateBreadcrumbSchema([
    { name: "Home", url: "https://tnwebz.com" },
    { name: "About", url: "https://tnwebz.com/about" },
  ]),
];

const CORE_AREAS = [
  {
    title: "Website & E-commerce Development",
    desc: "Fast, responsive business websites, portfolios and online stores built with semantic HTML, technical SEO foundations and clear enquiry flows.",
    href: "/services/website-development",
  },
  {
    title: "Mobile App Development",
    desc: "Custom Android and iOS applications designed around customer workflows, device capabilities and backend integrations.",
    href: "/services/mobile-app-development",
  },
  {
    title: "Custom Software & Web Apps",
    desc: "Browser-based dashboards, customer portals, billing and inventory systems, and workflow automation scoped to business rules.",
    href: "/services/custom-software-development",
  },
] as const;

const TECHNOLOGIES = [
  "React",
  "Next.js",
  "TypeScript",
  "JavaScript",
  "Tailwind CSS",
  "Node.js",
  "Firebase",
  "PostgreSQL",
  "Supabase",
  "Framer Motion",
  "Vercel",
  "Cloudflare",
];

export default async function AboutPage() {
  const tiers = await getLivePricingTiers();
  const starter = formatINR(getTierById(tiers, "starter").price);
  const pro = formatINR(getTierById(tiers, "professional").price);
  const ent = formatINR(getTierById(tiers, "enterprise").price);

  return (
    <StudioPage
      label="About"
      title="About TNWebz"
      intro="TNWebz is a website, mobile app and custom software development studio serving Chengalpattu district, Chennai and surrounding areas in Tamil Nadu."
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(aboutSchema).replace(/</g, "\\u003c"),
        }}
      />

      <div className="space-y-14 border-t border-zinc-300 pt-10">
        {/* Mission & Approach */}
        <section aria-labelledby="mission-heading" className="max-w-3xl space-y-4">
          <h2 id="mission-heading" className="text-2xl font-medium text-zinc-950">
            How we approach development
          </h2>
          <p className="leading-relaxed text-zinc-700">
            We start with the people who will use the product. A photography studio may need visitors to browse work and enquire about a date. A retail business may need product browsing and checkout. A team managing orders may need a shared record of each handoff. Those real tasks guide the screens, content and integrations we plan.
          </p>
          <p className="leading-relaxed text-zinc-700">
            Our workflow covers discovery, planning, UI design review, implementation, responsive and functional testing, and launch support according to agreed terms. You can bring an existing website, a rough sketch or a manual task you want to streamline.
          </p>
        </section>

        {/* Founder Profile */}
        <section id="founder" aria-labelledby="founder-heading" className="border-t border-zinc-200 pt-10">
          <div className="grid gap-8 rounded-2xl border border-zinc-200 bg-white p-7 sm:p-8 md:grid-cols-[200px_1fr] md:items-start">
            <div className="relative h-52 w-52 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 md:h-52 md:w-[200px]">
              <Image
                src={FOUNDER_PROFILE.photo}
                alt={FOUNDER_PROFILE.photoAlt}
                fill
                sizes="200px"
                className="object-cover object-top"
              />
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Founder
                </p>
                <h2 id="founder-heading" className="mt-1 text-2xl font-medium text-zinc-950">
                  {FOUNDER_PROFILE.name}
                </h2>
                <p className="text-sm font-medium text-zinc-700">
                  {FOUNDER_PROFILE.designation} &middot; {FOUNDER_PROFILE.company}
                </p>
              </div>
              {FOUNDER_PROFILE.bioParagraphs.map((paragraph, idx) => (
                <p key={idx} className="text-sm leading-relaxed text-zinc-700">
                  {paragraph}
                </p>
              ))}
              <p className="text-sm text-zinc-600">
                <strong className="text-zinc-900">Education:</strong> {FOUNDER_PROFILE.education}.
              </p>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Technical Expertise
                </p>
                <ul className="flex flex-wrap gap-2">
                  {FOUNDER_PROFILE.expertise.map((skill) => (
                    <li
                      key={skill}
                      className="rounded-full border border-zinc-200 bg-[#f5f5f3] px-3 py-1 text-xs font-medium text-zinc-800"
                    >
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-wrap gap-5 pt-1 text-sm font-medium underline underline-offset-4">
                <a href={FOUNDER_PROFILE.links.portfolio} target="_blank" rel="noopener noreferrer">
                  Personal Portfolio
                </a>
                <a href={FOUNDER_PROFILE.links.linkedin} target="_blank" rel="noopener noreferrer">
                  LinkedIn
                </a>
                <a href={FOUNDER_PROFILE.links.github} target="_blank" rel="noopener noreferrer">
                  GitHub
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Core Expertise */}
        <section aria-labelledby="expertise-heading" className="border-t border-zinc-200 pt-10">
          <h2 id="expertise-heading" className="mb-6 text-2xl font-medium text-zinc-950">
            Core development expertise
          </h2>
          <div className="grid gap-5 md:grid-cols-3">
            {CORE_AREAS.map((area) => (
              <Link
                key={area.href}
                href={area.href}
                className="group rounded-2xl border border-zinc-200 bg-white p-6 transition-colors hover:border-zinc-400"
              >
                <h3 className="text-lg font-medium text-zinc-950 group-hover:text-zinc-700">
                  {area.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  {area.desc}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900">
                  Explore service
                  <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Industries & Technologies */}
        <section className="grid gap-8 border-t border-zinc-200 pt-10 md:grid-cols-2">
          <div>
            <h2 className="mb-3 text-2xl font-medium text-zinc-950">
              Industries served
            </h2>
            <p className="text-sm leading-relaxed text-zinc-700">
              Our published public portfolio features builds for photography and creative studios, fitness centres and gyms, and retail e-commerce brands. We also scope websites, apps and workflow software for restaurants, hospitality, healthcare, education, manufacturing, professional services and startups.
            </p>
          </div>
          <div>
            <h2 className="mb-3 text-2xl font-medium text-zinc-950">
              Technologies we use
            </h2>
            <ul className="flex flex-wrap gap-2">
              {TECHNOLOGIES.map((tech) => (
                <li
                  key={tech}
                  className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-800"
                >
                  {tech}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Verified Portfolio Evidence */}
        <section aria-labelledby="projects-heading" className="border-t border-zinc-200 pt-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <h2 id="projects-heading" className="text-2xl font-medium text-zinc-950">
              Published project examples
            </h2>
            <Link href="/portfolio" className="text-sm font-medium underline underline-offset-4">
              View full portfolio
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {clients.slice(0, 6).map((project) => (
              <li key={project.id}>
                <Link
                  href={`/work/${project.id}`}
                  className="block rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400"
                >
                  <p className="text-xs font-medium text-zinc-500">
                    {project.industry || project.category || "Website"}
                  </p>
                  <h3 className="mt-1 text-base font-medium text-zinc-950">
                    {project.websiteName}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-sm text-zinc-600">
                    {project.description}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Transparency, Pricing & Consultations */}
        <section className="grid gap-6 border-t border-zinc-200 pt-10 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="mb-2 text-xl font-medium text-zinc-950">
              Published packages &amp; policies
            </h2>
            <p className="text-sm leading-relaxed text-zinc-700">
              Starter {starter} one-time &middot; Professional {pro} one-time &middot; Enterprise starting from {ent}. Source code handover is included only in Professional and Enterprise packages. Domain and hosting renewals are covered for life under packages offering those benefits.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium text-zinc-700 underline underline-offset-4">
              <Link href="/terms">Terms</Link>
              <Link href="/payment-terms">Payment Terms</Link>
              <Link href="/privacy-policy">Privacy Policy</Link>
              <Link href="/refund-policy">Refund Policy</Link>
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="mb-2 text-xl font-medium text-zinc-950">
              Service areas &amp; consultations
            </h2>
            <p className="text-sm leading-relaxed text-zinc-700">
              TNWebz serves Chengalpattu district, OMR, Tambaram, Chennai and nearby Tamil Nadu hubs. Consultations are available in English and Tamil remotely or in person by appointment in Chengalpattu and Chennai.
            </p>
            <p className="mt-3 text-sm text-zinc-700">
              Phone: <a href={`tel:${SITE_CONFIG.phone.replace(/[^+\d]/g, "")}`} className="underline">{SITE_CONFIG.phone}</a> &middot; Email: <a href={`mailto:${SITE_CONFIG.email}`} className="underline">{SITE_CONFIG.email}</a>
            </p>
          </div>
        </section>

        <div className="flex flex-wrap gap-5 border-t border-zinc-200 pt-8 underline underline-offset-4">
          <Link href="/services">Compare development services</Link>
          <Link href="/locations">View service areas</Link>
          <Link href="/faq">Read project FAQs</Link>
          <Link href="/contact">Discuss your project</Link>
        </div>
      </div>
    </StudioPage>
  );
}
