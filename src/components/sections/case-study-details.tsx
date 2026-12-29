import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { clients, type ClientProject } from "@/lib/data";
import { getServiceBySlug } from "@/lib/services-data";
import { ProjectFaqs } from "@/components/sections/project-faqs";
import type { CaseStudySupplement } from "@/lib/case-studies";

export function CaseStudyDetails({
  project,
  study,
}: {
  project: ClientProject;
  study: CaseStudySupplement;
}) {
  const relatedServices = study.relatedServiceSlugs
    .map((slug) => getServiceBySlug(slug))
    .filter((s): s is NonNullable<typeof s> => s !== undefined);

  const relatedProjects = study.relatedProjectIds
    .map((id) => clients.find((c) => c.id === id))
    .filter((p): p is ClientProject => p !== undefined);

  const waText = encodeURIComponent(
    `Hi TNWebz, I saw the ${project.websiteName} project and would like to discuss a similar ${study.projectType.toLowerCase()}.`
  );

  return (
    <div className="bg-[#f5f5f3] border-t border-zinc-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16 space-y-16">
        {/* Project Snapshot */}
        <section aria-labelledby="case-study-overview">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600 mb-3">
            Case Study Details
          </p>
          <h2
            id="case-study-overview"
            className="text-2xl sm:text-3xl font-medium text-zinc-950 mb-8"
          >
            {project.websiteName} — Project Overview
          </h2>

          <dl className="grid gap-4 sm:grid-cols-3 mb-10">
            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <dt className="text-xs uppercase tracking-wider text-zinc-500">
                Project Type
              </dt>
              <dd className="mt-1 text-base font-medium text-zinc-950">
                {study.projectType}
              </dd>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <dt className="text-xs uppercase tracking-wider text-zinc-500">
                Industry
              </dt>
              <dd className="mt-1 text-base font-medium text-zinc-950">
                {project.industry || "Business"}
              </dd>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <dt className="text-xs uppercase tracking-wider text-zinc-500">
                Deployment Reference
              </dt>
              <dd className="mt-1 text-base font-medium text-zinc-950">
                {study.linkStatus}
              </dd>
            </div>
          </dl>

          <div className="grid gap-8 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 bg-white p-7">
              <h3 className="text-lg font-medium text-zinc-950 mb-2">
                Project Objective
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600">
                {study.objective}
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-7">
              <h3 className="text-lg font-medium text-zinc-950 mb-2">
                Design &amp; Development Approach
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600">
                {study.approach}
              </p>
            </div>
          </div>
        </section>

        {/* Verified Features */}
        <section aria-labelledby="verified-features" className="border-t border-zinc-200/70 pt-12">
          <h2 id="verified-features" className="text-2xl font-medium text-zinc-950 mb-6">
            Demonstrated Features
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {study.features.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700"
              >
                <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-zinc-950 mt-0.5" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Relevant Services */}
        {relatedServices.length > 0 && (
          <section aria-labelledby="project-services" className="border-t border-zinc-200/70 pt-12">
            <h2 id="project-services" className="text-2xl font-medium text-zinc-950 mb-6">
              Related Development Services
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {relatedServices.map((svc) => (
                <Link
                  key={svc.slug}
                  href={`/services/${svc.slug}`}
                  className="group rounded-xl border border-zinc-200 bg-white p-6 transition-colors hover:border-zinc-400"
                >
                  <h3 className="text-base font-medium text-zinc-950 group-hover:text-zinc-700">
                    {svc.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm text-zinc-600">
                    {svc.heroDescription}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900">
                    Explore service
                    <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Related Projects */}
        {relatedProjects.length > 0 && (
          <section aria-labelledby="related-work" className="border-t border-zinc-200/70 pt-12">
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 id="related-work" className="text-2xl font-medium text-zinc-950">
                Related Projects
              </h2>
              <Link href="/portfolio" className="text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950">
                View all projects
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {relatedProjects.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/work/${rel.id}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-400"
                >
                  <div className="relative aspect-video bg-zinc-100">
                    <Image
                      src={rel.image}
                      alt={`${rel.websiteName} website preview`}
                      fill
                      sizes="(min-width: 640px) 45vw, 90vw"
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="text-lg font-medium text-zinc-950 group-hover:underline">
                      {rel.websiteName}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm text-zinc-600">
                      {rel.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Project FAQs */}
        {study.faqs.length > 0 && (
          <section aria-labelledby="project-faqs" className="border-t border-zinc-200/70 pt-12">
            <h2 id="project-faqs" className="text-2xl font-medium text-zinc-950 mb-6">
              Project FAQs
            </h2>
            <ProjectFaqs faqs={study.faqs} />
          </section>
        )}

        {/* CTA */}
        <section className="border-t border-zinc-200/70 pt-12 text-center">
          <h2 className="text-2xl sm:text-3xl font-medium text-zinc-950 mb-3">
            Need a Similar {study.projectType}?
          </h2>
          <p className="mx-auto max-w-xl text-sm sm:text-base text-zinc-600 mb-6">
            Share your requirements to discuss scope, timeline and package pricing with TNWebz.
          </p>
          <a
            href={`https://wa.me/918608113558?text=${waText}`}
            className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-7 py-3.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            Discuss a Similar Project
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </section>
      </div>
    </div>
  );
}
