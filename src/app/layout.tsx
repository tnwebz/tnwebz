import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Navbar } from "@/components/ui/navbar";
import Footer from "@/components/Footer";
import { FloatingWhatsApp } from "@/components/ui/floating-whatsapp";
import { AdminProvider } from "@/lib/AdminContext";
import { Ga4Scripts } from "@/components/analytics/ga4-scripts";

const geistSans = localFont({
  src: "../../public/fonts-geist-latin.woff2",
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "../../public/fonts-geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tnwebz.com"),
  title: {
    default: "Website, App & Custom Software Development in Chengalpattu & Chennai | TNWebz",
    template: "%s | TNWebz",
  },
  description:
    "TNWebz is a website, mobile app, and custom software development studio serving Chengalpattu district, Maraimalai Nagar, Guduvanchery, Tambaram, and Chennai.",
  keywords: [
    "website development Chengalpattu",
    "custom software development Chengalpattu",
    "mobile app development Chengalpattu",
    "website development Chennai",
    "web developer Chengalpattu",
    "app development Chennai",
    "business website development",
    "TNWebz",
  ],
  authors: [{ name: "TNWebz" }],
  creator: "TNWebz",
  publisher: "TNWebz",
  alternates: {
    canonical: "https://tnwebz.com",
  },
  openGraph: {
    title: "Website, App & Custom Software Development in Chengalpattu & Chennai | TNWebz",
    description:
      "TNWebz builds custom websites, mobile apps, and custom software for businesses across Chengalpattu district and Chennai.",
    url: "https://tnwebz.com",
    siteName: "TNWebz",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Website, App & Custom Software Development in Chengalpattu & Chennai | TNWebz",
    description:
      "TNWebz builds custom websites, mobile apps, and custom software for businesses across Chengalpattu district and Chennai.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-IN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased overflow-x-clip overscroll-x-none`}
    >
      <body className="min-h-full flex flex-col overflow-x-clip overscroll-x-none">
        <AdminProvider>
          <Navbar />
          {children}
          <Footer />
          <FloatingWhatsApp />
          <Ga4Scripts />
        </AdminProvider>
      </body>
    </html>
  );
}
