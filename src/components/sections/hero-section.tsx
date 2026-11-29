import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { SITE_CONFIG } from "@/lib/seo-config";

export function HeroSection() {
  return (
    <section className="flex min-h-[90dvh] items-center bg-[#f5f5f3] px-6 pb-16 pt-28 text-zinc-950 sm:px-10 lg:min-h-dvh lg:px-16">
      <div className="mx-auto grid w-full max-w-[90rem] gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-end lg:gap-12">
        <h1 className="max-w-[12ch] text-[clamp(3.3rem,8vw,8rem)] font-semibold leading-[0.96] tracking-tight lg:font-serif lg:font-medium">
          Websites, apps and custom software
        </h1>
        <div className="max-w-lg">
          <p className="text-lg leading-relaxed text-zinc-700 sm:text-xl">
            TNWebz develops websites, mobile apps and software for businesses in{" "}
            <Link href="/locations/chengalpattu" className="underline decoration-zinc-400 underline-offset-4">Chengalpattu district</Link>{" "}
            and <Link href="/locations/chennai" className="underline decoration-zinc-400 underline-offset-4">Chennai</Link>.
            Tell us what your customers or staff need to do, from booking a visit to tracking an order.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <a href="https://wa.me/918608113558" className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3.5 font-medium text-white hover:bg-zinc-800">
              <MessageCircle aria-hidden="true" className="size-5" /> Discuss your project
            </a>
            <Link href="/services" className="font-medium underline underline-offset-4">Explore services</Link>
          </div>
          <ul className="mt-8 space-y-3 text-sm text-zinc-700">
            <li><a className="inline-flex items-center gap-3" href="tel:+918608113558"><Phone aria-hidden="true" className="size-4" />+91 8608113558</a></li>
            <li><a className="inline-flex items-center gap-3" href={`mailto:${SITE_CONFIG.email}`}><Mail aria-hidden="true" className="size-4" />{SITE_CONFIG.email}</a></li>
            <li><Link className="inline-flex items-center gap-3" href="/locations"><MapPin aria-hidden="true" className="size-4" />View service areas in Tamil Nadu</Link></li>
          </ul>
        </div>
      </div>
    </section>
  );
}
