import Link from "next/link";
import { StudioPage } from "@/components/studio-page";
import { SITE_CONFIG } from "@/lib/seo-config";
import { formatINR } from "@/lib/pricing-config";
import { getLivePricingTiers, getTierById } from "@/lib/pricing-server";
import { generateBreadcrumbSchema, pageMetadata } from "@/lib/seo-utils";

export const metadata = pageMetadata(
  "Contact TNWebz for a Project Estimate",
  "Contact TNWebz by phone, email or WhatsApp to discuss a website, mobile app or custom software project in Chengalpattu or Chennai. Consultations in English and Tamil.",
  "/contact",
);

const contactSchema = [
  {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contact TNWebz",
    url: "https://tnwebz.com/contact",
    isPartOf: { "@id": "https://tnwebz.com/#website" },
    about: { "@id": "https://tnwebz.com/#organization" },
  },
  generateBreadcrumbSchema([
    { name: "Home", url: "https://tnwebz.com" },
    { name: "Contact", url: "https://tnwebz.com/contact" },
  ]),
];

export default async function ContactPage() {
  const tiers = await getLivePricingTiers();
  const starter = formatINR(getTierById(tiers, "starter").price);
  const pro = formatINR(getTierById(tiers, "professional").price);
  const ent = formatINR(getTierById(tiers, "enterprise").price);

  return (
    <StudioPage
      label="Contact"
      title="Discuss your project with TNWebz"
      intro="Tell us what you want your customers or staff to be able to do. We use that brief to discuss scope, package pricing and timing in English or Tamil."
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(contactSchema).replace(/</g, "\\u003c"),
        }}
      />

      <div className="grid gap-10 border-t border-zinc-300 pt-8 md:grid-cols-2">
        <section>
          <h2 className="mb-5 text-2xl font-medium">Contact TNWebz</h2>
          <ul className="space-y-4 underline underline-offset-4">
            <li><a href={`tel:${SITE_CONFIG.phone.replace(/[^+\d]/g, "")}`}>Call {SITE_CONFIG.phone}</a></li>
            <li><a href={`mailto:${SITE_CONFIG.email}`}>Email {SITE_CONFIG.email}</a></li>
            <li><a href={`https://wa.me/${SITE_CONFIG.phone.replace(/\D/g, "")}?text=Hi%20TNWebz%2C%20I%20would%20like%20to%20discuss%20a%20project.`}>Message TNWebz on WhatsApp</a></li>
            <li><Link href="/#contact">Prepare a project enquiry with the form</Link></li>
          </ul>
          <div className="mt-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-600 mb-3">
              Official Social Profiles
            </h3>
            <div className="flex flex-wrap gap-4 text-sm font-medium underline underline-offset-4">
              <a href={SITE_CONFIG.social.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
              <a href={SITE_CONFIG.social.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
              <a href={SITE_CONFIG.social.youtube} target="_blank" rel="noopener noreferrer">YouTube</a>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="mb-4 text-2xl font-medium">What to include</h2>
            <ul className="list-disc space-y-3 pl-5 leading-relaxed text-zinc-700">
              <li>Your business, service area and current website, if you have one.</li>
              <li>The first task a customer or staff member needs to complete.</li>
              <li>Any existing systems, launch date or budget range we should allow for.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm leading-relaxed text-zinc-700">
            <h3 className="font-medium text-zinc-950 mb-1">Consultations &amp; Service Areas</h3>
            <p>
              Remote consultations are available in English and Tamil across all service areas. In-person consultation is available <strong>by appointment</strong> in Chengalpattu and Chennai.
            </p>
            <p className="mt-2 text-xs text-zinc-600">
              Published website packages: Starter {starter} &middot; Professional {pro} &middot; Enterprise from {ent}. Source code handover is included in Professional and Enterprise packages.
            </p>
          </div>
        </section>
      </div>

      <nav aria-label="Explore TNWebz" className="mt-12 flex flex-wrap gap-5 border-t border-zinc-200 pt-8 text-sm font-medium underline underline-offset-4">
        <Link href="/services">Services</Link>
        <Link href="/portfolio">Portfolio</Link>
        <Link href="/locations">Service areas</Link>
        <Link href="/faq">FAQs</Link>
        <Link href="/about">About TNWebz</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/payment-terms">Payment Terms</Link>
        <Link href="/privacy-policy">Privacy Policy</Link>
        <Link href="/refund-policy">Refund Policy</Link>
      </nav>
    </StudioPage>
  );
}
