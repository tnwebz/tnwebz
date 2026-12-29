import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { clients, type ClientProject } from "@/lib/data";

// Honest, verified service-to-project mapping.
// Services without matching completed projects (mobile apps, custom software, web apps, redesign, maintenance)
// intentionally show a general portfolio link rather than misrepresenting website projects.
const SERVICE_PROJECT_IDS: Record<string, string[]> = {
  "website-development": ["photo-studio", "gprs-photography", "dino-gym"],
  "business-website-development": [
    "armburst-gym",
    "subha-modeling-studio",
    "dino-gym",
  ],
  "ecommerce-development": ["dry-fruits-nuts", "lights-up-candles"],
};

export function RelatedProjects({
  serviceSlug,
  serviceName,
}: {
  serviceSlug: string;
  serviceName: string;
}) {
  const mappedIds = SERVICE_PROJECT_IDS[serviceSlug] || [];
  const projects: ClientProject[] = mappedIds
    .map((id) => clients.find((c) => c.id === id))
    .filter((p): p is ClientProject => p !== undefined);

  if (projects.length === 0) {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-white p-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-medium text-zinc-900 mb-2">
              Our Project Portfolio
            </h2>
            <p className="text-sm leading-relaxed text-zinc-600">
              Our published public case studies currently focus on completed
              website and e-commerce builds. Browse the portfolio to review our
              design quality and engineering approach, or ask us about scoping{" "}
              {serviceName.toLowerCase()} for your business.
            </p>
          </div>
          <Link
            href="/portfolio"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            Explore Our Projects
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 border-t border-zinc-200/60">
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-medium text-zinc-900">
            Related Projects
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Selected TNWebz builds demonstrating our {serviceName.toLowerCase()}{" "}
            work.
          </p>
        </div>
        <Link
          href="/portfolio"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950"
        >
          View all projects
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <Link
            key={project.id}
            href={`/work/${project.id}`}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-zinc-200/80 bg-white transition-all hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950"
          >
            <div className="relative aspect-video bg-zinc-100">
              <Image
                src={project.image}
                alt={`${project.websiteName} website preview`}
                fill
                sizes="(min-width: 1024px) 340px, (min-width: 640px) 45vw, 90vw"
                className="object-cover object-top transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  {project.industry && <span>{project.industry}</span>}
                  {project.industry && project.category && (
                    <span aria-hidden="true">•</span>
                  )}
                  {project.category && <span>{project.category}</span>}
                </div>
                <h3 className="text-lg font-medium text-zinc-900 group-hover:text-zinc-600 transition-colors">
                  {project.websiteName}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-600">
                  {project.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900">
                View Project
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform motion-reduce:transition-none group-hover:translate-x-1"
                />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
