import Link from 'next/link';
import { locations } from '@/lib/location-data';
import { services } from '@/lib/services-data';
import { SITE_CONFIG } from '@/lib/seo-config';

export default function Footer() {
  return (
    <footer className="bg-zinc-950 text-white py-16 px-4 border-t border-zinc-900">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 mb-12 animate-in fade-in duration-700">
          {/* Brand & Info */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <span className="bg-zinc-800 text-white w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black tracking-tight">
                TN
              </span>
              <span className="text-white font-bold text-xl">
                TNWebz
              </span>
            </div>
            <p className="text-zinc-400 text-sm leading-relaxed mb-4">
              Website, mobile app and custom software development for Chengalpattu district and Chennai.
            </p>
            <div className="text-zinc-400 text-sm">
              <a className="block hover:text-white" href="tel:+918608113558">+91 8608113558</a>
              <a className="mt-1 inline-block hover:text-white" href={"mailto:" + SITE_CONFIG.email}>{SITE_CONFIG.email}</a>
            </div>
          </div>

          {/* Services Links */}
          <div>
            <h2 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
              Services
            </h2>
            <ul className="space-y-3 text-zinc-400 text-sm">
              {services.map((svc) => (
                <li key={svc.slug}>
                  <Link 
                    href={`/services/${svc.slug}`} 
                    className="hover:text-white transition-colors"
                  >
                    {svc.shortName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h2 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
              Company
            </h2>
            <ul className="space-y-3 text-zinc-400 text-sm">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/portfolio" className="hover:text-white transition-colors">
                  Portfolio
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white transition-colors">
                  All Services
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-white transition-colors">Project FAQs</Link>
              </li>
              <li>
                <Link href="/locations" className="hover:text-white transition-colors">All Service Areas</Link>
              </li>
              <li>
                <Link href="/#refer-and-earn" className="hover:text-red-400 font-medium transition-colors">
                  Refer & Earn (10%)
                </Link>
              </li>
            </ul>
          </div>

          {/* Areas We Serve */}
          <div className="md:col-span-2">
            <h2 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
              Areas We Serve
            </h2>
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-zinc-400 text-sm">
              {locations.map((loc) => (
                <li key={loc.slug}>
                  <Link 
                    href={`/locations/${loc.slug}`} 
                    className="hover:text-white transition-colors"
                  >
                    {loc.cityName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-zinc-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-zinc-500 text-sm">
            © {new Date().getFullYear()} TNWebz. All rights reserved.
          </p>
          <div className="flex flex-wrap justify-center md:justify-end gap-x-6 gap-y-2 text-zinc-500 text-sm">
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
            <Link href="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/refund-policy" className="hover:text-white transition-colors">
              Refund &amp; Cancellation Policy
            </Link>
            <Link href="/payment-terms" className="hover:text-white transition-colors">
              Payment Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
