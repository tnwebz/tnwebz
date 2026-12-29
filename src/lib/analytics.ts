// src/lib/analytics.ts
// Privacy-safe GA4 conversion event helper for TNWebz.
// Never pass PII (names, phone numbers, emails, or message bodies) in event parameters.

export type ConversionEventName =
  | "whatsapp_click"
  | "phone_click"
  | "email_click"
  | "contact_form_success"
  | "pricing_package_select"
  | "project_enquiry_click";

export interface SafeConversionParams {
  page_path?: string;
  package_name?: string;
  billing_mode?: string;
  service_context?: string;
  enquiry_channel?: string;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function normalizeGa4MeasurementId(raw?: string | null): string {
  return (raw ?? "").trim();
}

export function isValidGa4MeasurementId(measurementId: string): boolean {
  return /^G-[A-Z0-9]+$/i.test(measurementId);
}

export function trackConversionEvent(
  eventName: ConversionEventName,
  params: SafeConversionParams = {}
) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  window.gtag("event", eventName, {
    ...params,
    page_path: params.page_path ?? window.location.pathname,
  });
}
