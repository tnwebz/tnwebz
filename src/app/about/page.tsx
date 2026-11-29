import Link from "next/link";
import { StudioPage } from "@/components/studio-page";

import { pageMetadata } from "@/lib/seo-utils";

export const metadata = pageMetadata(
  "About the TNWebz Development Studio",
  "Meet TNWebz, a website, app and custom software studio serving Chengalpattu district and Chennai. See how we plan projects and review examples of our work.",
  "/about",
);

export default function AboutPage() {
  return (
    <StudioPage label="About" title="About TNWebz" intro="TNWebz is a website, mobile app and custom software development studio serving Chengalpattu district and Chennai.">
      <section className="max-w-2xl space-y-5 border-t border-zinc-300 pt-8">
        <h2 className="text-2xl font-medium">How we scope a project</h2>
        <p>We start with the people who will use the product. A photography studio may need visitors to browse work and enquire about a date. A team managing orders may need a shared record of each handoff. Those tasks guide the screens, content and integrations we plan.</p>
        <p>We discuss the first release, review designs with you, then build and test the agreed features. You can bring an existing website, a sketch or a description of a task that takes too long today.</p>
        <div className="flex flex-wrap gap-5 pt-2 underline underline-offset-4">
          <Link href="/portfolio">Browse project examples</Link>
          <Link href="/services">Compare development services</Link>
          <Link href="/contact">Discuss your project</Link>
        </div>
      </section>
    </StudioPage>
  );
}
