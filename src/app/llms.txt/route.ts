import { NextResponse } from "next/server";
import { getLivePricingTiers, getTierById } from "@/lib/pricing-server";
import { formatINR } from "@/lib/pricing-config";

export async function GET() {
  const tiers = await getLivePricingTiers();
  const starter = formatINR(getTierById(tiers, "starter").price);
  const pro = formatINR(getTierById(tiers, "professional").price);
  const ent = formatINR(getTierById(tiers, "enterprise").price);

  const body = `# TNWebz

> Website, mobile app, e-commerce and custom software development studio serving Chengalpattu district and Chennai, Tamil Nadu, India.

- Website: https://tnwebz.com
- Phone: +91 8608113558
- Email: tnwebzz@gmail.com
- Languages: English, Tamil
- Consultations: Remote worldwide; in-person consultation available by appointment in Chengalpattu and Chennai.

## Official Website Packages (One-Time)
- Starter: ${starter} (customized UI, responsive mobile layout, SEO-friendly development, lifetime domain and hosting renewals under package benefits; source code handover not included)
- Professional: ${pro} (adds advanced animations, priority support, and source code handover)
- Enterprise: Starting from ${ent} (adds multiple-user functionality, industrial-grade architecture, and source code handover)

## Confirmed Policies
- Source code handover is included only in Professional and Enterprise packages.
- Domain and hosting renewals are covered for life under packages offering these benefits.
- In-person consultation is available by appointment in Chengalpattu and Chennai.
- Offline billing and thermal printer hardware compatibility depends on project requirements.

## Core Services
- [Website Development](https://tnwebz.com/services/website-development)
- [Business Website Development](https://tnwebz.com/services/business-website-development)
- [E-commerce Development](https://tnwebz.com/services/ecommerce-development)
- [Mobile App Development](https://tnwebz.com/services/mobile-app-development)
- [Web Application Development](https://tnwebz.com/services/web-application-development)
- [Custom Software Development](https://tnwebz.com/services/custom-software-development)
- [Website Redesign](https://tnwebz.com/services/website-redesign)
- [Website Maintenance](https://tnwebz.com/services/website-maintenance)

## Key Pages
- [Services Directory](https://tnwebz.com/services)
- [Pricing & Packages](https://tnwebz.com/pricing)
- [Blog & Guides](https://tnwebz.com/blog)
- [Website Development Cost in Chennai & Chengalpattu](https://tnwebz.com/blog/website-development-cost-chennai-chengalpattu)
- [What Is Included in a ${starter} Business Website?](https://tnwebz.com/blog/starter-business-website-package-guide)
- [How Much Does Custom Billing Software Cost?](https://tnwebz.com/blog/custom-billing-software-cost-guide)
- [How Offline Billing Software Works Without Internet](https://tnwebz.com/blog/how-offline-billing-software-works)
- [Service Areas](https://tnwebz.com/locations) — Chengalpattu, Chennai, OMR, Tambaram, Maraimalai Nagar, Guduvancheri, Singaperumal Koil, Urapakkam, Vandalur, Kelambakkam, Siruseri, Mahabalipuram
- [Project Portfolio](https://tnwebz.com/portfolio)
- [Frequently Asked Questions](https://tnwebz.com/faq)
- [About TNWebz](https://tnwebz.com/about)
- [Contact](https://tnwebz.com/contact)
`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
