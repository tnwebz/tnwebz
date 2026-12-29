// src/lib/pricing-server.ts
// Server-side pricing loader integrated with Firestore settings/pricing and validated fallback.

import {
  PRICING_TIERS,
  formatINR,
  type PricingTier,
} from "@/lib/pricing-config";

const DEFAULT_FIRESTORE_PRICING_URL =
  "https://firestore.googleapis.com/v1/projects/tnwebz/databases/(default)/documents/settings/pricing";

interface FirestoreNumberValue {
  integerValue?: string;
  doubleValue?: number;
}

interface FirestorePricingDoc {
  fields?: {
    prices?: {
      mapValue?: {
        fields?: Record<
          string,
          {
            mapValue?: {
              fields?: {
                price?: FirestoreNumberValue;
                yearlyPrice?: FirestoreNumberValue;
              };
            };
          }
        >;
      };
    };
  };
  prices?: Record<string, { price?: number; yearlyPrice?: number }>;
}

function parseFirestoreNumber(val?: FirestoreNumberValue | number): number | null {
  if (typeof val === "number" && Number.isFinite(val) && val > 0) return val;
  if (val && typeof val === "object") {
    if (typeof val.doubleValue === "number" && Number.isFinite(val.doubleValue) && val.doubleValue > 0) {
      return val.doubleValue;
    }
    if (typeof val.integerValue === "string") {
      const n = Number(val.integerValue);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

function applyPriceOverrides(raw: FirestorePricingDoc): PricingTier[] {
  const firestoreMap = raw.fields?.prices?.mapValue?.fields;
  const plainMap = raw.prices;

  return PRICING_TIERS.map((fallback) => {
    let priceOverride: number | null = null;
    let yearlyOverride: number | null = null;

    if (firestoreMap && firestoreMap[fallback.name]?.mapValue?.fields) {
      const f = firestoreMap[fallback.name].mapValue!.fields!;
      priceOverride = parseFirestoreNumber(f.price);
      yearlyOverride = parseFirestoreNumber(f.yearlyPrice);
    } else if (plainMap && plainMap[fallback.name]) {
      priceOverride = parseFirestoreNumber(plainMap[fallback.name].price);
      yearlyOverride = parseFirestoreNumber(plainMap[fallback.name].yearlyPrice);
    }

    const price = priceOverride ?? fallback.price;
    const yearlyPrice = yearlyOverride ?? fallback.yearlyPrice;
    const formatted = formatINR(price);

    return {
      ...fallback,
      price,
      yearlyPrice,
      priceLabel: fallback.isStartingFrom ? `Starting from ${formatted}` : formatted,
    };
  });
}

export async function getLivePricingTiers(): Promise<PricingTier[]> {
  const endpoint = process.env.TNWEBZ_PRICING_ENDPOINT || DEFAULT_FIRESTORE_PRICING_URL;
  const isCustomTestEndpoint = Boolean(process.env.TNWEBZ_PRICING_ENDPOINT);

  try {
    const res = await fetch(
      endpoint,
      isCustomTestEndpoint
        ? { cache: "no-store", signal: AbortSignal.timeout(2500) }
        : { next: { revalidate: 300, tags: ["pricing"] }, signal: AbortSignal.timeout(2500) }
    );

    if (!res.ok) {
      return [...PRICING_TIERS];
    }

    const data = (await res.json()) as FirestorePricingDoc;
    return applyPriceOverrides(data);
  } catch {
    // Fallback safely to validated static pricing-config.ts
    return [...PRICING_TIERS];
  }
}

export function getTierById(tiers: readonly PricingTier[], id: PricingTier["id"]): PricingTier {
  return tiers.find((t) => t.id === id) ?? PRICING_TIERS.find((t) => t.id === id)!;
}

export function applyPricingTokens(text: string, tiers: readonly PricingTier[]): string {
  const starter = formatINR(getTierById(tiers, "starter").price);
  const pro = formatINR(getTierById(tiers, "professional").price);
  const ent = formatINR(getTierById(tiers, "enterprise").price);

  return text
    .replace(/₹7,499/g, starter)
    .replace(/₹14,999/g, pro)
    .replace(/₹29,999/g, ent);
}
