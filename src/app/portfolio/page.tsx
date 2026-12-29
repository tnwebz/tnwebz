import Link from "next/link";
import Image from "next/image";
import { clients } from "@/lib/data";
import { StudioPage } from "@/components/studio-page";

import { generateBreadcrumbSchema, pageMetadata } from "@/lib/seo-utils";

export const metadata = pageMetadata(
  "Website Development Project Portfolio",
  "Explore TNWebz website projects for photography, fitness and retail businesses. Open a project to see its design and visit the linked website.",
  "/portfolio",
);

const portfolioSchema = [
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "TNWebz Website Project Portfolio",
    url: "https://tnwebz.com/portfolio",
    isPartOf: { "@id": "https://tnwebz.com/#website" },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: clients.map((project, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: project.websiteName,
        url: `https://tnwebz.com/work/${project.id}`,
      })),
    },
  },
  generateBreadcrumbSchema([
    { name: "Home", url: "https://tnwebz.com" },
    { name: "Portfolio", url: "https://tnwebz.com/portfolio" },
  ]),
];

const PORTFOLIO_CATEGORIES = [
  {
    name: "Photography & Creative",
    ids: ["photo-studio", "gprs-photography", "subha-modeling-studio"],
  },
  {
    name: "Fitness",
    ids: ["dino-gym", "armburst-gym"],
  },
  {
    name: "E-commerce",
    ids: ["dry-fruits-nuts", "lights-up-candles"],
  },
] as const;

export default function PortfolioPage() {
  return (
    <StudioPage label="Portfolio" title="Website project portfolio" intro="Browse TNWebz project examples across photography, fitness and online retail. Each case study page includes verified features, screenshots and links to related services.">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(portfolioSchema).replace(/</g, "\\u003c"),
        }}
      />
      <div className="space-y-14">
        {PORTFOLIO_CATEGORIES.map((category) => {
          const items = category.ids
            .map((id) => clients.find((c) => c.id === id))
            .filter((p): p is (typeof clients)[number] => p !== undefined);
          return (
            <section key={category.name} aria-labelledby={`cat-${category.name}`}>
              <h2
                id={`cat-${category.name}`}
                className="mb-6 text-2xl font-medium text-zinc-950"
              >
                {category.name}
              </h2>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((project) => (
                  <li key={project.id}>
                    <Link
                      href={`/work/${project.id}`}
                      className="group block h-full overflow-hidden rounded-xl border border-zinc-200 bg-white hover:border-zinc-500 transition-colors"
                    >
                      <div className="relative aspect-video bg-zinc-100">
                        <Image
                          src={project.image}
                          alt={`${project.websiteName} website preview`}
                          fill
                          sizes="(min-width: 1024px) 310px, (min-width: 640px) 45vw, 90vw"
                          className="object-cover object-top"
                        />
                      </div>
                      <div className="space-y-2 p-5">
                        <p className="text-xs font-medium text-zinc-500">
                          {project.category || "Website Development"}
                          {project.industry ? ` • ${project.industry}` : ""}
                        </p>
                        <h3 className="text-lg font-medium group-hover:underline">
                          {project.websiteName}
                        </h3>
                        <p className="text-sm leading-relaxed text-zinc-600">
                          {project.description}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <div className="mt-14 rounded-2xl border border-zinc-200 bg-white p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium text-zinc-950">Planning a similar project?</h2>
          <p className="mt-1 text-sm text-zinc-600">Explore our services or contact TNWebz for a tailored estimate.</p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm font-medium underline underline-offset-4">
          <Link href="/services">Compare services</Link>
          <Link href="/contact">Contact TNWebz</Link>
        </div>
      </div>
      <p className="mt-8 text-zinc-700">For the latest project additions, visit the <Link href="/#portfolio" className="underline underline-offset-4">homepage portfolio</Link>.</p>
    </StudioPage>
  );
}
