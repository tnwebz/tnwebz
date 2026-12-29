import { PRICING_TIERS, formatINR, type PricingTier } from "@/lib/pricing-config";

interface ComparisonTableProps {
  id: string;
  heading: string;
  intro: string;
  colA: string;
  colB: string;
  rows: readonly { factor: string; a: string; b: string }[];
}

function ComparisonTable({ id, heading, intro, colA, colB, rows }: ComparisonTableProps) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="text-2xl font-medium text-zinc-950">
        {heading}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
        {intro}
      </p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-[#f5f5f3]">
              <th scope="col" className="px-5 py-3.5 font-semibold text-zinc-900">Factor</th>
              <th scope="col" className="px-5 py-3.5 font-semibold text-zinc-900">{colA}</th>
              <th scope="col" className="px-5 py-3.5 font-semibold text-zinc-900">{colB}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {rows.map((row) => (
              <tr key={row.factor} className="hover:bg-zinc-50/70">
                <th scope="row" className="px-5 py-3.5 font-medium text-zinc-900">{row.factor}</th>
                <td className="px-5 py-3.5 text-zinc-700 leading-relaxed">{row.a}</td>
                <td className="px-5 py-3.5 text-zinc-700 leading-relaxed">{row.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function WebsiteVsAppComparison({
  tiers = PRICING_TIERS,
}: {
  tiers?: readonly PricingTier[];
} = {}) {
  const starter = formatINR((tiers[0] ?? PRICING_TIERS[0]).price);
  const pro = formatINR((tiers[1] ?? PRICING_TIERS[1]).price);
  const ent = formatINR((tiers[2] ?? PRICING_TIERS[2]).price);

  return (
    <ComparisonTable
      id="website-vs-app"
      heading="Website vs Mobile Application"
      intro="Start with the platform that matches how customers discover and use your business."
      colA="Website"
      colB="Mobile App"
      rows={[
        { factor: "Best for", a: "Search discovery, service info, enquiries, and product browsing.", b: "Repeat customer usage, push notifications, and phone-native features." },
        { factor: "Access", a: "Opens instantly in any browser without installation.", b: "Installed from Google Play or the Apple App Store." },
        { factor: "Pricing model", a: `Published packages from ${starter} one-time (Professional ${pro}, Enterprise from ${ent}).`, b: "Custom quotation based on platforms (Android/iOS), screens, and integrations." },
        { factor: "Maintenance", a: "Browser updates and content/security maintenance.", b: "Ongoing OS updates, store policy compliance, and device testing." },
      ]}
    />
  );
}

export function BusinessVsEcommerceComparison() {
  return (
    <ComparisonTable
      id="business-vs-ecommerce"
      heading="Business Website vs E-Commerce Website"
      intro="Choose based on whether visitors enquire about a service or complete purchases online."
      colA="Business Website"
      colB="E-Commerce Website"
      rows={[
        { factor: "Primary goal", a: "Build trust, explain services, and capture leads/enquiries.", b: "Browse catalogues, add to cart, pay online, and manage orders." },
        { factor: "Core features", a: "Service pages, portfolio, FAQs, WhatsApp & contact forms.", b: "Product listings, variants, cart, checkout, payment gateway, order tracking." },
        { factor: "Suitability", a: "Studios, clinics, gyms, consultants, B2B suppliers.", b: "Retail brands, D2C products, packaged goods, local stores selling online." },
        { factor: "Cost drivers", a: "Page count, custom design, animations, and content scope.", b: "Catalogue size, payment/shipping integrations, and inventory workflows." },
      ]}
    />
  );
}

export function CustomVsSubscriptionComparison() {
  return (
    <ComparisonTable
      id="custom-vs-subscription"
      heading="Custom Software vs Subscription Software"
      intro="Compare owning a tailored workflow tool against paying monthly for off-the-shelf SaaS."
      colA="Custom Software"
      colB="Subscription (SaaS) Software"
      rows={[
        { factor: "Workflow fit", a: "Built directly around your rules, user roles, and handoffs.", b: "Designed for general use; teams adapt processes to the tool." },
        { factor: "Cost structure", a: "Custom quotation for initial build plus agreed support scope.", b: "Recurring monthly/annual per-user or tier fees." },
        { factor: "Integrations", a: "Tailored connections to existing tools, imports, or hardware where supported.", b: "Limited to the vendor's built-in integrations and API plans." },
        { factor: "When to choose", a: "When manual workarounds cost significant time across teams.", b: "When a standard product already covers your core workflow cleanly." },
      ]}
    />
  );
}

export function RedesignVsNewComparison() {
  return (
    <ComparisonTable
      id="redesign-vs-new"
      heading="Website Redesign vs New Website Development"
      intro="Decide whether to modernize your current site or start from a clean architecture."
      colA="Website Redesign"
      colB="New Website Development"
      rows={[
        { factor: "Starting point", a: "Existing domain, URLs, copy, and search equity to preserve.", b: "Fresh structure, copy, and information architecture." },
        { factor: "Key focus", a: "Improving mobile UX, speed, SEO, navigation, and conversions.", b: "Launching a complete digital presence from scratch." },
        { factor: "Risk to manage", a: "Redirect mapping and preserving indexed URLs during launch.", b: "Planning content, photography, and initial search discoverability." },
        { factor: "Best for", a: "Businesses with an outdated, slow, or non-responsive site.", b: "New businesses or launches without an existing website." },
      ]}
    />
  );
}
