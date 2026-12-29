import { Check, Minus, ArrowRight } from "lucide-react";
import {
  PRICING_TIERS,
  formatINR,
  type PricingTier,
} from "@/lib/pricing-config";

const COMPARISON_ROWS = [
  { label: "Customized UI Design", values: [true, true, true] },
  { label: "Responsive Mobile Layout", values: [true, true, true] },
  { label: "SEO-Friendly Development", values: [true, true, true] },
  { label: "Lifetime Domain & Hosting Renewals", values: [true, true, true] },
  { label: "Source Code Handover", values: [false, true, true] },
  { label: "Advanced Animations", values: [false, true, true] },
  { label: "Priority Support", values: [false, true, true] },
  { label: "Multiple-User Functionality", values: [false, false, true] },
  { label: "Industrial-Grade Architecture", values: [false, false, true] },
] as const;

export function PricingComparison({
  tiers = PRICING_TIERS,
}: {
  tiers?: readonly PricingTier[];
} = {}) {
  const starterFormatted = formatINR((tiers[0] ?? PRICING_TIERS[0]).price);

  return (
    <section
      aria-labelledby="pricing-comparison-heading"
      className="bg-white px-4 pb-20 pt-8 sm:px-8 lg:px-14"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 text-center">
          <h3
            id="pricing-comparison-heading"
            className="text-2xl font-medium text-zinc-950 md:text-3xl"
          >
            Compare Website Packages
          </h3>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
            TNWebz website development packages start from {starterFormatted}. The final project cost depends on requirements, features, integrations and project scope.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#f5f5f3]">
                <th scope="col" className="px-5 py-4 font-semibold text-zinc-900">
                  Included Feature
                </th>
                {tiers.map((tier) => (
                  <th
                    key={tier.id}
                    scope="col"
                    className="px-5 py-4 text-center font-semibold text-zinc-900"
                  >
                    <div>{tier.name}</div>
                    <div className="mt-0.5 text-xs font-normal text-zinc-600">
                      {tier.priceLabel}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label} className="hover:bg-zinc-50/70">
                  <th scope="row" className="px-5 py-3.5 font-medium text-zinc-800">
                    {row.label}
                  </th>
                  {row.values.map((included, idx) => (
                    <td key={idx} className="px-5 py-3.5 text-center">
                      {included ? (
                        <Check
                          aria-label="Included"
                          className="mx-auto h-4 w-4 text-zinc-950"
                        />
                      ) : (
                        <Minus
                          aria-label="Not included"
                          className="mx-auto h-4 w-4 text-zinc-300"
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 text-center">
          <a
            href="https://wa.me/918608113558?text=Hi%20TNWebz%2C%20I%20would%20like%20a%20custom%20project%20quotation."
            className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2"
          >
            Request a Custom Quotation
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
