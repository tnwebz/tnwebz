import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { SITE_CONFIG } from "@/lib/seo-config";

export function HeroSection() {
  return (
    <section className="flex min-h-[90dvh] items-center bg-[#f5f5f3] px-6 pb-16 pt-28 text-zinc-950 sm:px-10 lg:min-h-dvh lg:px-16">
      <div className="mx-auto grid w-full max-w-[90rem] gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16">
        <h1 className="max-w-[14ch] text-[clamp(2.7rem,6vw,5.6rem)] font-semibold leading-[1.02] tracking-tight lg:font-serif lg:font-medium">
          Website, App &amp; Custom Software Development in Chengalpattu and Chennai
        </h1>
        <div className="max-w-xl">
          <p className="text-xl leading-relaxed text-zinc-700 sm:text-2xl lg:text-[1.5rem]">
            TNWebz develops professional websites, mobile applications, e-commerce platforms and custom business software for businesses across{" "}
            <Link href="/locations/chengalpattu" className="underline decoration-zinc-400 underline-offset-4 hover:decoration-zinc-900">Chengalpattu</Link>,{" "}
            <Link href="/locations/chennai" className="underline decoration-zinc-400 underline-offset-4 hover:decoration-zinc-900">Chennai</Link>{" "}
            and surrounding areas in Tamil Nadu.
          </p>
          <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
            We help businesses build their online presence, streamline operations and create digital solutions around their actual requirements.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-5 text-base sm:text-lg">
            <a href="https://wa.me/918608113558?text=Hi%20TNWebz%2C%20I%20would%20like%20to%20discuss%20a%20project." className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3.5 font-medium text-white transition-colors motion-reduce:transition-none hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2">
              <MessageCircle aria-hidden="true" className="size-5" /> Discuss Your Project
            </a>
            <Link href="/services" className="font-medium underline underline-offset-4 hover:text-zinc-600">Explore Our Services</Link>
          </div>
          <ul className="mt-8 space-y-3 text-base text-zinc-700">
            <li><a className="inline-flex items-center gap-3" href="tel:+918608113558"><Phone aria-hidden="true" className="size-4" />+91 8608113558</a></li>
            <li><a className="inline-flex items-center gap-3" href={`mailto:${SITE_CONFIG.email}`}><Mail aria-hidden="true" className="size-4" />{SITE_CONFIG.email}</a></li>
            <li><Link className="inline-flex items-center gap-3" href="/locations"><MapPin aria-hidden="true" className="size-4" />View service areas in Tamil Nadu</Link></li>
          </ul>
        </div>
      </div>
    </section>
  );
}
