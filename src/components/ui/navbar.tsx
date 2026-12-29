"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Menu, X } from "lucide-react";
import { useAdmin } from "@/lib/AdminContext";

const NAV_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const { isAdmin, toggleAdmin } = useAdmin();
  const clickCount = useRef(0);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Password modal state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    handleScroll(); // Check on mount
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => () => {
    if (clickTimeoutRef.current) clearTimeout(clickTimeoutRef.current);
  }, []);

  const handleLogoClick = () => {
    if (clickTimeoutRef.current) clearTimeout(clickTimeoutRef.current);
    clickCount.current += 1;
    if (clickCount.current < 3) {
      clickTimeoutRef.current = setTimeout(() => { clickCount.current = 0; }, 1000);
      return;
    }
    clickCount.current = 0;
    if (isAdmin) {
      toggleAdmin();
    } else {
      setShowPasswordModal(true);
      setPasswordError("");
      setPasswordInput("");
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === "0728") {
      toggleAdmin();
      setShowPasswordModal(false);
      setPasswordInput("");
    } else {
      setPasswordError("Incorrect password!");
    }
  };

  return (
    <>
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-all duration-300 px-4 py-4 sm:px-8 lg:py-6 lg:px-16",
          isScrolled || isMenuOpen
            ? "bg-white/90 backdrop-blur-md shadow-sm border-b border-zinc-200/50"
            : "bg-white/20 backdrop-blur-md",
        )}
      >
        <div className="mx-auto flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xl sm:text-2xl font-bold tracking-tight text-black">
              <button
                type="button"
                onClick={handleLogoClick}
                className="flex items-center justify-center cursor-pointer focus:outline-none"
                aria-label="TNWebz Logo"
              >
                <Image
                  src="/brand/tnwebz-z.svg"
                  alt=""
                  width={36}
                  height={36}
                />
              </button>
              <Link href="/" className="text-black">
                TNWebz
              </Link>
            </div>

            {/* Desktop nav */}
            <nav aria-label="Main" className="hidden items-center justify-center gap-10 text-sm text-zinc-600 lg:flex absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="transition-colors hover:text-black font-medium"
                >
                  {link.label}
                </a>
              ))}
              {isAdmin && (
                <Link
                  href="/admin/seo"
                  className="px-2.5 py-1 rounded-md bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors"
                >
                  SEO Autopilot
                </Link>
              )}
            </nav>

            {/* Mobile Menu Toggle */}
            <button
              className="lg:hidden p-2 text-black transition-colors"
              aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <Menu className="h-6 w-6" />
              )}
            </button>
          </div>

          {/* Mobile Dropdown Menu */}
          {isMenuOpen && (
            <nav id="mobile-navigation" aria-label="Main" className="mt-4 flex flex-col gap-4 text-base font-medium text-zinc-600 lg:hidden pb-4">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="transition-colors hover:text-black block"
                  onClick={() => setIsMenuOpen(false)}
                >
                  {link.label}
                </a>
              ))}
              {isAdmin && (
                <Link
                  href="/admin/seo"
                  className="text-black font-semibold block"
                  onClick={() => setIsMenuOpen(false)}
                >
                  SEO Autopilot
                </Link>
              )}
            </nav>
          )}
        </div>
      </header>

      {/* Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm relative animate-in fade-in zoom-in-95 duration-200">
            <button
              aria-label="Close admin access"
              onClick={() => setShowPasswordModal(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="mb-6">
              <div className="w-12 h-12 bg-zinc-100 rounded-full flex items-center justify-center mb-4">
                <Image
                  src="/brand/tnwebz-z.svg"
                  alt=""
                  width={28}
                  height={28}
                />
              </div>
              <h3 className="text-xl font-bold text-zinc-900">Admin Access</h3>
              <p className="text-sm text-zinc-500 mt-1">
                Please enter the security PIN to continue.
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit}>
              <input
                type="password"
                autoFocus
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setPasswordError("");
                }}
                placeholder="Enter PIN"
                className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all mb-2 font-mono text-center tracking-widest text-lg"
              />
              {passwordError && (
                <p className="text-sm text-red-500 mb-4">{passwordError}</p>
              )}
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-200 text-zinc-700 font-medium hover:bg-zinc-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-black text-white font-medium hover:bg-zinc-800 transition-colors"
                >
                  Unlock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
