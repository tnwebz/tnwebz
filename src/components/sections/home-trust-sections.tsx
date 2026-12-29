import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Cpu,
  Layers,
  MapPin,
  SearchCheck,
  ShieldCheck,
  Smartphone,
  Wrench,
} from "lucide-react";

const WHY_CHOOSE = [
  {
    title: "Customized Design",
    description:
      "Websites and applications shaped around individual business requirements and brand identity rather than rigid templates.",
    icon: Compass,
  },
  {
    title: "Modern Technologies",
    description:
      "Built with maintainable frameworks and clean architecture that keep your website or application reliable over time.",
    icon: Cpu,
  },
  {
    title: "Mobile-Friendly Experience",
    description:
      "Responsive layouts tested across smartphones, tablets and desktop screens for smooth browsing everywhere.",
    icon: Smartphone,
  },
  {
    title: "SEO-Friendly Foundation",
    description:
      "Semantic HTML, structured metadata, accessibility and search-friendly practices built into every project from day one.",
    icon: SearchCheck,
  },
  {
    title: "Transparent Project Scope",
    description:
      "Clear discussion of requirements, deliverables, pricing and development stages before build work begins.",
    icon: ShieldCheck,
  },
  {
    title: "Ongoing Technical Support",
    description:
      "Maintenance and update options structured around agreed project requirements after launch.",
    icon: Wrench,
  },
  {
    title: "Scalable Development",
    description:
      "Modular code and data structures designed with future features and system maintainability in mind.",
    icon: Layers,
  },
  {
    title: "Local Business Understanding",
    description:
      "Practical consultation and development support for businesses across Chengalpattu, Chennai and nearby Tamil Nadu hubs.",
    icon: MapPin,
  },
] as const;

export function WhyChooseSection() {
  return (
    <section
      aria-labelledby="why-choose-heading"
      className="bg-white px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-[90rem]">
        <div className="mb-12 max-w-2xl">
          <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-600">
            Why TNWebz
          </p>
          <h2
            id="why-choose-heading"
            className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl lg:text-5xl"
          >
            Why Businesses Choose TNWebz
          </h2>
          <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
            Practical engineering, clear communication and responsive design focused on how your customers and team actually use the product.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_CHOOSE.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="border-t border-zinc-200 pt-6"
              >
                <Icon aria-hidden="true" className="mb-4 h-5 w-5 text-zinc-900" />
                <h3 className="text-lg font-medium text-zinc-950">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const PORTFOLIO_INDUSTRIES = [
  {
    name: "Photography & Creative Studios",
    application:
      "Portfolio presentation, curated galleries, studio showcases and date-based booking enquiries.",
    href: "/work/photo-studio",
    cta: "See photography project",
  },
  {
    name: "Fitness Centres & Gyms",
    application:
      "Training programme overviews, facility highlights and direct membership enquiry forms.",
    href: "/work/dino-gym",
    cta: "See fitness project",
  },
  {
    name: "Retail & E-Commerce",
    application:
      "Product catalogues, shopping baskets, online ordering flows and storefront management.",
    href: "/work/dry-fruits-nuts",
    cta: "See e-commerce project",
  },
] as const;

const CAPABLE_INDUSTRIES = [
  {
    name: "Restaurants & Food Businesses",
    application: "Digital menu websites, enquiry workflows and order management systems.",
    href: "/services/web-application-development",
  },
  {
    name: "Hotels, Resorts & Hospitality",
    application: "Property presentation, accommodation details and direct booking enquiries.",
    href: "/services/business-website-development",
  },
  {
    name: "Healthcare Businesses",
    application: "Mobile-friendly clinic websites, service pages and appointment enquiry flows.",
    href: "/services/website-development",
  },
  {
    name: "Educational Institutions",
    application: "Course directories, campus information and structured admission enquiries.",
    href: "/services/website-development",
  },
  {
    name: "Manufacturing & Suppliers",
    application: "B2B product catalogs, capability profiles and RFQ enquiry forms.",
    href: "/services/custom-software-development",
  },
  {
    name: "Professional Service Providers",
    application: "Trust-focused corporate websites designed to explain expertise and capture leads.",
    href: "/services/business-website-development",
  },
  {
    name: "Startups & Technology Companies",
    application: "Fast marketing sites, browser-based web apps and custom workflow software.",
    href: "/services/web-application-development",
  },
] as const;

export function IndustriesSection() {
  return (
    <section
      aria-labelledby="industries-heading"
      className="bg-[#f5f5f3] px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-[90rem]">
        <div className="mb-12 max-w-2xl">
          <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-600">
            Industries
          </p>
          <h2
            id="industries-heading"
            className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl lg:text-5xl"
          >
            Digital Solutions for Different Industries
          </h2>
          <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
            We distinguish industries represented in our public portfolio from additional sectors our development capabilities support.
          </p>
        </div>

        {/* Portfolio-backed industries */}
        <h3 className="mb-5 text-sm font-semibold uppercase tracking-wider text-zinc-900">
          Industries in Our Public Portfolio
        </h3>
        <div className="mb-12 grid gap-5 md:grid-cols-3">
          {PORTFOLIO_INDUSTRIES.map((item) => (
            <div
              key={item.name}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-6"
            >
              <div>
                <h4 className="text-lg font-medium text-zinc-950">
                  {item.name}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  {item.application}
                </p>
              </div>
              <Link
                href={item.href}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-950"
              >
                {item.cta}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        {/* Additional supported industries */}
        <h3 className="mb-5 text-sm font-semibold uppercase tracking-wider text-zinc-900">
          Additional Industries We Can Support
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABLE_INDUSTRIES.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className="group rounded-xl border border-zinc-200/80 bg-white/80 p-5 transition-colors hover:border-zinc-400 hover:bg-white"
            >
              <h4 className="text-base font-medium text-zinc-950 group-hover:text-zinc-700">
                {item.name}
              </h4>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                {item.application}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const TECH_GROUPS = [
  {
    category: "Frontend",
    summary: "Fast, accessible, server-rendered interfaces designed for search visibility and responsive UX.",
    items: ["React", "Next.js", "TypeScript", "JavaScript", "Tailwind CSS", "Framer Motion"],
  },
  {
    category: "Backend & APIs",
    summary: "Maintainable application logic, integrations and API workflows for business operations.",
    items: ["Node.js", "Next.js App Router", "REST APIs"],
  },
  {
    category: "Database & Storage",
    summary: "Structured data storage and real-time updates matched to project scale.",
    items: ["Firebase", "PostgreSQL", "Supabase"],
  },
  {
    category: "Mobile & Deployment",
    summary: "Reliable cloud hosting and mobile-ready engineering built for smooth delivery.",
    items: ["Android Development", "Vercel", "Cloudflare"],
  },
] as const;

export function TechnologiesSection() {
  return (
    <section
      aria-labelledby="technologies-heading"
      className="bg-white px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-[90rem]">
        <div className="mb-12 max-w-2xl">
          <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-600">
            Technology Stack
          </p>
          <h2
            id="technologies-heading"
            className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl lg:text-5xl"
          >
            Built with Modern Technologies
          </h2>
          <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
            We choose proven, maintainable tools so your website, app or software stays fast, secure and easy to extend as your business grows.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {TECH_GROUPS.map((group) => (
            <div
              key={group.category}
              className="rounded-2xl border border-zinc-200/80 bg-[#f5f5f3]/60 p-6"
            >
              <h3 className="text-lg font-medium text-zinc-950">
                {group.category}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {group.summary}
              </p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {group.items.map((tech) => (
                  <li
                    key={tech}
                    className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-800"
                  >
                    {tech}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const PROCESS_STEPS = [
  {
    step: "01",
    title: "Discovery",
    description:
      "Understand business requirements, target users, existing systems and project goals.",
  },
  {
    step: "02",
    title: "Planning",
    description:
      "Define project scope, features, technical requirements and expected deliverables.",
  },
  {
    step: "03",
    title: "Design",
    description:
      "Prepare user interface concepts and review layouts with the customer.",
  },
  {
    step: "04",
    title: "Development",
    description:
      "Develop the website, application or software according to the agreed scope.",
  },
  {
    step: "05",
    title: "Testing",
    description:
      "Verify functionality, responsiveness, accessibility and relevant performance requirements.",
  },
  {
    step: "06",
    title: "Launch and Support",
    description:
      "Deploy the approved solution and provide support according to the agreed terms.",
  },
] as const;

export function ProcessSection() {
  return (
    <section
      aria-labelledby="process-heading"
      className="bg-[#f5f5f3] px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-[90rem]">
        <div className="mb-12 max-w-2xl">
          <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-600">
            How We Work
          </p>
          <h2
            id="process-heading"
            className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl lg:text-5xl"
          >
            From Idea to Launch
          </h2>
          <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
            A structured six-stage workflow that keeps scope, design review, testing and launch predictable.
          </p>
        </div>

        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PROCESS_STEPS.map((item) => (
            <li
              key={item.step}
              className="rounded-2xl border border-zinc-200/80 bg-white p-6"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-zinc-950 text-xs font-semibold text-white">
                {item.step}
              </span>
              <h3 className="mt-4 text-lg font-medium text-zinc-950">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {item.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
