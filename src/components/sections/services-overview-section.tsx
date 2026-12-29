import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Code2,
  Globe,
  Layers,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Wrench,
} from "lucide-react";

const SERVICE_CARDS = [
  {
    title: "Website Development",
    href: "/services/website-development",
    description:
      "Fast, responsive and SEO-friendly websites designed for businesses, professionals and growing brands.",
    icon: Globe,
  },
  {
    title: "Business Website Development",
    href: "/services/business-website-development",
    description:
      "Professional business websites that showcase services, build credibility and generate customer enquiries.",
    icon: Building2,
  },
  {
    title: "E-commerce Development",
    href: "/services/ecommerce-development",
    description:
      "Online stores with product management, shopping carts, payment integration and order management.",
    icon: ShoppingBag,
  },
  {
    title: "Mobile App Development",
    href: "/services/mobile-app-development",
    description:
      "Custom Android and iOS applications designed around customer needs and business operations.",
    icon: Smartphone,
  },
  {
    title: "Web Application Development",
    href: "/services/web-application-development",
    description:
      "Interactive dashboards, customer portals and browser-based applications for business workflows.",
    icon: Layers,
  },
  {
    title: "Custom Software Development",
    href: "/services/custom-software-development",
    description:
      "Customized billing systems, inventory management tools, automation solutions and business software.",
    icon: Code2,
  },
  {
    title: "Website Redesign",
    href: "/services/website-redesign",
    description:
      "Modern website redesigns that improve usability, responsiveness, performance and customer experience.",
    icon: RefreshCw,
  },
  {
    title: "Website Maintenance",
    href: "/services/website-maintenance",
    description:
      "Ongoing website updates, performance monitoring, technical maintenance and support.",
    icon: Wrench,
  },
] as const;

export function ServicesOverviewSection() {
  return (
    <section
      id="services"
      aria-labelledby="services-overview-heading"
      className="relative bg-[#f5f5f3] px-4 py-20 sm:px-8 md:py-28 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-[90rem]">
        {/* Header */}
        <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between lg:mb-16">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-900">
              Services
            </p>
            <h2
              id="services-overview-heading"
              className="text-3xl font-medium tracking-tight text-zinc-900 md:text-4xl lg:text-5xl"
            >
              Our Development Services
            </h2>
            <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
              TNWebz builds websites, online stores, mobile applications and
              custom business software for organizations across{" "}
              <Link
                href="/locations/chengalpattu"
                className="font-medium text-zinc-900 underline decoration-zinc-400 underline-offset-4 hover:decoration-zinc-900"
              >
                Website Development in Chengalpattu
              </Link>
              ,{" "}
              <Link
                href="/locations/chennai"
                className="font-medium text-zinc-900 underline decoration-zinc-400 underline-offset-4 hover:decoration-zinc-900"
              >
                Website Development in Chennai
              </Link>{" "}
              and nearby{" "}
              <Link
                href="/locations"
                className="underline decoration-zinc-400 underline-offset-4 hover:text-zinc-900"
              >
                Tamil Nadu service areas
              </Link>
              . Learn{" "}
              <Link
                href="/about"
                className="underline decoration-zinc-400 underline-offset-4 hover:text-zinc-900"
              >
                about TNWebz
              </Link>
              , review{" "}
              <Link
                href="/faq"
                className="underline decoration-zinc-400 underline-offset-4 hover:text-zinc-900"
              >
                project FAQs
              </Link>
              , or{" "}
              <Link
                href="/contact"
                className="underline decoration-zinc-400 underline-offset-4 hover:text-zinc-900"
              >
                contact our team
              </Link>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Link
              href="/portfolio"
              className="text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950"
            >
              Explore Our Projects
            </Link>
            <Link
              href="/services"
              className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-medium text-white transition-colors motion-reduce:transition-none hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2"
            >
              View All Services
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* 8 Service Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group flex h-full flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_20px_40px_rgba(0,0,0,0.02),0_1px_3px_rgba(0,0,0,0.01)] transition-all duration-200 motion-reduce:transition-none hover:-translate-y-0.5 hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2"
              >
                <div>
                  <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 transition-colors motion-reduce:transition-none group-hover:bg-zinc-950 group-hover:text-white">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-medium text-zinc-900">
                    {card.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                    {card.description}
                  </p>
                </div>

                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900">
                  Learn more
                  <ArrowRight
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform motion-reduce:transition-none group-hover:translate-x-1"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
