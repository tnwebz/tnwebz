import Link from "next/link";
import { StudioPage } from "@/components/studio-page";
import { SITE_CONFIG } from "@/lib/seo-config";

import { pageMetadata } from "@/lib/seo-utils";

export const metadata = pageMetadata(
  "Contact TNWebz for a Project Estimate",
  "Contact TNWebz by phone, email or WhatsApp to discuss a website, app or custom software project. See what to include in a brief for your estimate.",
  "/contact",
);

export default function ContactPage() {
  return (
    <StudioPage label="Contact" title="Discuss your project with TNWebz" intro="Tell us what you want your customers or staff to be able to do. We use that brief to discuss scope, cost and timing.">
      <div className="grid gap-10 border-t border-zinc-300 pt-8 md:grid-cols-2">
        <section>
          <h2 className="mb-5 text-2xl font-medium">Contact the studio</h2>
          <ul className="space-y-4 underline underline-offset-4">
            <li><a href={`tel:${SITE_CONFIG.phone.replace(/[^+\d]/g, "")}`}>Call {SITE_CONFIG.phone}</a></li>
            <li><a href={`mailto:${SITE_CONFIG.email}`}>Email {SITE_CONFIG.email}</a></li>
            <li><a href={`https://wa.me/${SITE_CONFIG.phone.replace(/\D/g, "")}`}>Message TNWebz on WhatsApp</a></li>
            <li><Link href="/#contact">Prepare a project enquiry with the form</Link></li>
          </ul>
        </section>
        <section>
          <h2 className="mb-5 text-2xl font-medium">What to include</h2>
          <ul className="list-disc space-y-3 pl-5 leading-relaxed text-zinc-700">
            <li>Your business, service area and current website, if you have one.</li>
            <li>The first task a customer or staff member needs to complete.</li>
            <li>Any existing systems, launch date or budget range we should allow for.</li>
          </ul>
        </section>
      </div>
    </StudioPage>
  );
}
