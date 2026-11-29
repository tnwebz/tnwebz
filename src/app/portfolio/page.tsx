import Link from "next/link";
import Image from "next/image";
import { clients } from "@/lib/data";
import { StudioPage } from "@/components/studio-page";

import { pageMetadata } from "@/lib/seo-utils";

export const metadata = pageMetadata(
  "Website Development Project Portfolio",
  "Explore TNWebz website projects for photography, fitness and retail businesses. Open a project to see its design and visit the linked website.",
  "/portfolio",
);

export default function PortfolioPage() {
  return (
    <StudioPage label="Portfolio" title="Website project portfolio" intro="Browse TNWebz project examples across photography, fitness and retail. Each project page includes a preview and a link to the website.">
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {clients.map(project => (
          <li key={project.id}>
            <Link href={`/work/${project.id}`} className="group block h-full overflow-hidden rounded-xl border border-zinc-200 bg-white hover:border-zinc-500">
              <div className="relative aspect-video bg-zinc-100">
                <Image src={project.image} alt={`${project.websiteName} website preview`} fill sizes="(min-width: 1024px) 310px, (min-width: 640px) 45vw, 90vw" className="object-cover object-top" />
              </div>
              <div className="space-y-2 p-5">
                <h2 className="text-lg font-medium group-hover:underline">{project.websiteName}</h2>
                <p className="text-sm leading-relaxed text-zinc-600">{project.description}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-zinc-700">For the latest project additions, visit the <Link href="/#portfolio" className="underline underline-offset-4">homepage portfolio</Link>.</p>
    </StudioPage>
  );
}
