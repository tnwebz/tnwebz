// src/lib/pricing-config.ts
// Single source of truth for TNWebz published website development packages.

export interface PricingTier {
  id: "starter" | "professional" | "enterprise";
  name: string;
  price: number;
  yearlyPrice: number;
  priceLabel: string;
  description: string;
  isStartingFrom?: boolean;
}

export const PRICING_TIERS: readonly PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    price: 7499,
    yearlyPrice: 2999,
    priceLabel: "₹7,499",
    description:
      "Perfect for small businesses and personal brands looking to establish their online presence.",
  },
  {
    id: "professional",
    name: "Professional",
    price: 14999,
    yearlyPrice: 11999,
    priceLabel: "₹14,999",
    description:
      "Ideal for growing businesses that need a polished and feature-rich website.",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 29999,
    yearlyPrice: 23999,
    priceLabel: "Starting from ₹29,999",
    isStartingFrom: true,
    description:
      "Advanced solution with industrial-grade architecture for large-scale applications.",
  },
] as const;

export const STARTER_PRICE = PRICING_TIERS[0].price; // 7499
export const PROFESSIONAL_PRICE = PRICING_TIERS[1].price; // 14999
export const ENTERPRISE_PRICE = PRICING_TIERS[2].price; // 29999

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export const STARTER_PRICE_FORMATTED = formatINR(STARTER_PRICE); // ₹7,499
export const PROFESSIONAL_PRICE_FORMATTED = formatINR(PROFESSIONAL_PRICE); // ₹14,999
export const ENTERPRISE_PRICE_FORMATTED = formatINR(ENTERPRISE_PRICE); // ₹29,999
