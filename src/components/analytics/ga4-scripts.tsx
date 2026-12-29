"use client";

import Script from "next/script";
import { useEffect } from "react";
import { isValidGa4MeasurementId, trackConversionEvent } from "@/lib/analytics";

const measurementId = (process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ?? "").trim();
const IS_VALID_GA4_ID = isValidGa4MeasurementId(measurementId);

export function Ga4Scripts() {
  useEffect(() => {
    if (!IS_VALID_GA4_ID) return;

    const handleLinkClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";

      if (href.startsWith("tel:")) {
        trackConversionEvent("phone_click");
      } else if (href.startsWith("mailto:")) {
        trackConversionEvent("email_click");
      } else if (href.includes("wa.me/") || href.includes("whatsapp.com")) {
        trackConversionEvent("whatsapp_click", {
          enquiry_channel: "whatsapp",
        });
      }
    };

    document.addEventListener("click", handleLinkClick, { passive: true });
    return () => document.removeEventListener("click", handleLinkClick);
  }, []);

  if (!IS_VALID_GA4_ID) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
      <Script id="tnwebz-ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${measurementId}', {
            anonymize_ip: true,
            cookie_domain: window.location.hostname === 'tnwebz.com' ? 'tnwebz.com' : 'auto'
          });
        `}
      </Script>
    </>
  );
}
