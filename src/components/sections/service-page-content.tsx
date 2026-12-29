// src/components/sections/service-page-content.tsx

import Link from "next/link";
import { ProjectFaqs } from "@/components/sections/project-faqs";
import { RelatedProjects } from "@/components/sections/related-projects";
import { PricingComparison } from "@/components/sections/pricing-comparison";
import {
  WebsiteVsAppComparison,
  BusinessVsEcommerceComparison,
  CustomVsSubscriptionComparison,
  RedesignVsNewComparison,
} from "@/components/sections/aeo-comparisons";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { ServiceData } from "@/lib/services-data";
import type { PricingTier } from "@/lib/pricing-config";

export function ServicePageContent({
  service,
  relatedServices,
  pricingTiers,
}: {
  service: ServiceData;
  relatedServices: { slug: string; name: string; shortName: string; description?: string }[];
  pricingTiers?: readonly PricingTier[];
}) {
  return (
    <main className="min-h-screen bg-[#f5f5f3]">
      {/* Breadcrumb */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-28 md:pt-36">
        <nav aria-label="Breadcrumb" className="text-sm text-zinc-500 mb-8">
          <ol className="flex items-center gap-2 flex-wrap">
            <li>
              <Link href="/" className="hover:text-zinc-900 transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="text-zinc-300">
              /
            </li>
            <li>
              <Link
                href="/services"
                className="hover:text-zinc-900 transition-colors"
              >
                Services
              </Link>
            </li>
            <li aria-hidden="true" className="text-zinc-300">
              /
            </li>
            <li className="text-zinc-900 font-medium">{service.name}</li>
          </ol>
        </nav>
      </div>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 pb-16">
        <p
          className="text-zinc-600 text-sm font-medium uppercase tracking-wider mb-4"
        >
          {service.name}
        </p>
        <h1
          className="text-3xl sm:text-4xl md:text-5xl font-medium text-zinc-900 mb-6 tracking-tight max-w-3xl"
        >
          {service.h1}
        </h1>
        <p
          className="text-lg text-zinc-600 max-w-2xl leading-relaxed"
        >
          {service.heroDescription}
        </p>

        {/* CTA */}
        <div className="mt-8">
          <a
            href="https://wa.me/918608113558"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 rounded-full bg-zinc-950 px-7 py-4 text-sm font-semibold uppercase tracking-widest text-white transition-all duration-300 hover:bg-zinc-800 hover:shadow-[0_10px_30px_rgba(0,0,0,0.15)]"
          >
            Discuss Your Project
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>

      {/* Overview */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-1">
            <h2 className="text-2xl font-medium text-zinc-900 mb-2">
              Overview
            </h2>
          </div>
          <div className="md:col-span-2">
            <p className="text-zinc-600 leading-relaxed text-base">
              {service.overview}
            </p>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
        <h2 className="text-2xl font-medium text-zinc-900 mb-8">
          What You Get
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {service.benefits.map((benefit, i) => (
            <div key={i} className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-zinc-900 mt-0.5 flex-shrink-0" />
              <span className="text-zinc-600 text-sm leading-relaxed">
                {benefit}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Target Customers */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
        <h2 className="text-2xl font-medium text-zinc-900 mb-8">
          Who This Is For
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {service.targetCustomers.map((customer, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-zinc-100 border border-zinc-300 flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-zinc-900" />
              </span>
              <span className="text-zinc-600 text-sm leading-relaxed">
                {customer}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Development Process */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
        <h2 className="text-2xl font-medium text-zinc-900 mb-8">
          Our Development Process
        </h2>
        <div className="space-y-6">
          {service.process.map((step, i) => (
            <div
              key={i}
              className="flex gap-4 sm:gap-6"
            >
              <div className="flex flex-col items-center">
                <span className="w-8 h-8 rounded-full bg-zinc-900 text-white flex items-center justify-center text-sm font-semibold flex-shrink-0">
                  {i + 1}
                </span>
                {i < service.process.length - 1 && (
                  <span className="w-px flex-1 bg-zinc-200 mt-2" />
                )}
              </div>
              <div className="pb-6">
                <h3 className="text-lg font-semibold text-zinc-900 mb-1">
                  {step.step}
                </h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Technologies */}
      {service.technologies.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
          <h2 className="text-2xl font-medium text-zinc-900 mb-8">
            Technologies We Use
          </h2>
          <div className="flex flex-wrap gap-3">
            {service.technologies.map((tech, i) => (
              <span
                key={i}
                className="px-4 py-2 bg-white border border-zinc-200 text-zinc-700 rounded-full text-sm font-medium"
              >
                {tech}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Decision-Making Comparison */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-8">
        {service.slug === "website-development" && (
          <PricingComparison tiers={pricingTiers} />
        )}
        {(service.slug === "business-website-development" ||
          service.slug === "ecommerce-development") && (
          <BusinessVsEcommerceComparison />
        )}
        {service.slug === "mobile-app-development" && (
          <WebsiteVsAppComparison tiers={pricingTiers} />
        )}
        {service.slug === "custom-software-development" && (
          <CustomVsSubscriptionComparison />
        )}
        {service.slug === "website-redesign" && <RedesignVsNewComparison />}
      </div>

      {/* FAQ */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
        <h2 className="text-2xl font-medium text-zinc-900 mb-8">
          Frequently Asked Questions
        </h2>
        <ProjectFaqs faqs={service.faqs} />
      </section>

      {/* Related Projects */}
      <RelatedProjects serviceSlug={service.slug} serviceName={service.name} />

      {/* Related Services */}
      {relatedServices.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-medium text-zinc-900">
                Related Services
              </h2>
              <p className="mt-1 text-sm text-zinc-600">
                Explore complementary development services from TNWebz.
              </p>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950"
            >
              View all services
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {relatedServices.map((related) => (
              <Link
                key={related.slug}
                href={`/services/${related.slug}`}
                className="group flex flex-col justify-between bg-white border border-zinc-200/80 rounded-xl p-6 hover:border-zinc-400 transition-all"
              >
                <div>
                  <h3 className="text-zinc-900 font-medium mb-2 group-hover:text-zinc-600 transition-colors">
                    {related.name}
                  </h3>
                  {related.description && (
                    <p className="text-zinc-600 text-sm leading-relaxed mb-4 line-clamp-2">
                      {related.description}
                    </p>
                  )}
                </div>
                <span className="text-sm text-zinc-700 flex items-center gap-1 font-medium">
                  Learn more{" "}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Areas We Serve */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
        <h2 className="text-2xl font-medium text-zinc-900 mb-8">
          Areas We Serve
        </h2>
        <div className="flex flex-wrap gap-3">
          {[
            { name: "Chengalpattu", slug: "chengalpattu" },
            { name: "Chennai", slug: "chennai" },
            { name: "OMR, Chennai", slug: "omr" },
            { name: "Tambaram", slug: "tambaram" },
            { name: "Guindy", slug: "guindy" },
            { name: "Kanchipuram", slug: "kanchipuram" },
            { name: "Sriperumbudur", slug: "sriperumbudur" },
            { name: "Chromepet", slug: "chromepet" },
            { name: "Pallavaram", slug: "pallavaram" },
            { name: "Avadi", slug: "avadi" },
            { name: "Mahabalipuram", slug: "mahabalipuram" },
          ].map((loc) => (
            <Link
              key={loc.slug}
              href={`/locations/${loc.slug}`}
              className="px-4 py-2 bg-white border border-zinc-200 text-zinc-600 rounded-full text-sm hover:border-zinc-400 hover:text-zinc-900 transition-all"
            >
              {loc.name}
            </Link>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-20 border-t border-zinc-200/60 text-center">
        <h2 className="text-3xl md:text-4xl font-medium text-zinc-900 mb-4">
          Ready to Start Your Project?
        </h2>
        <p className="text-zinc-600 max-w-lg mx-auto mb-8">
          Tell us about your project and we&apos;ll get back to you with a plan
          and timeline. No commitment required.
        </p>
        <a
          href="https://wa.me/918608113558"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-3 rounded-full bg-zinc-950 px-8 py-4 text-sm font-semibold uppercase tracking-widest text-white transition-all duration-300 hover:bg-zinc-800 hover:shadow-[0_10px_30px_rgba(0,0,0,0.15)]"
        >
          <svg
            className="h-5 w-5 fill-current"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
          </svg>
          Let&apos;s Talk on WhatsApp
        </a>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-sm font-medium text-zinc-700 underline underline-offset-4">
          <Link href="/faq">View project FAQs</Link>
          <Link href="/portfolio">Explore our portfolio</Link>
          <Link href="/contact">Contact TNWebz</Link>
        </div>
      </section>
    </main>
  );
}
