import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StudioPage } from "@/components/studio-page";
import { getPublishedArticles } from "@/lib/blog-data";
import { getLivePricingTiers, applyPricingTokens } from "@/lib/pricing-server";
import { generateBreadcrumbSchema, pageMetadata } from "@/lib/seo-utils";

export const metadata: Metadata = pageMetadata(
  "Blog & Development Guides",
  "Practical guides from TNWebz on website development costs in Chennai and Chengalpattu, Starter package inclusions, custom billing software pricing and offline billing.",
  "/blog",
);

export default async function BlogDirectoryPage() {
  const tiers = await getLivePricingTiers();
  const articles = getPublishedArticles().map((a) => ({
    ...a,
    title: applyPricingTokens(a.title, tiers),
    description: applyPricingTokens(a.description, tiers),
  }));

  const categories = Array.from(new Set(articles.map((a) => a.category)));

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "TNWebz Blog & Guides",
      url: "https://tnwebz.com/blog",
      publisher: { "@id": "https://tnwebz.com/#organization" },
      blogPost: articles.map((a) => ({
        "@type": "BlogPosting",
        headline: a.title,
        url: `https://tnwebz.com/blog/${a.slug}`,
        datePublished: a.publishedAt,
        dateModified: a.updatedAt,
      })),
    },
    generateBreadcrumbSchema([
      { name: "Home", url: "https://tnwebz.com" },
      { name: "Blog", url: "https://tnwebz.com/blog" },
    ]),
  ];

  return (
    <StudioPage
      label="Blog & Guides"
      title="Development guides and pricing insights"
      intro="Clear, factual guides covering website costs in Chennai and Chengalpattu, package breakdowns, custom billing software and offline architecture."
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schemas).replace(/</g, "\\u003c"),
        }}
      />

      <div className="space-y-14 border-t border-zinc-300 pt-10">
        {categories.map((category) => {
          const items = articles.filter((a) => a.category === category);
          return (
            <section key={category} aria-labelledby={`blog-cat-${category}`}>
              <h2
                id={`blog-cat-${category}`}
                className="mb-6 text-2xl font-medium text-zinc-950"
              >
                {category}
              </h2>
              <div className="grid gap-6 md:grid-cols-2">
                {items.map((article) => (
                  <Link
                    key={article.slug}
                    href={`/blog/${article.slug}`}
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-7 transition-colors hover:border-zinc-400"
                  >
                    <div>
                      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                        <span className="rounded-full bg-[#f5f5f3] px-3 py-1 font-medium text-zinc-700">
                          {article.category}
                        </span>
                        <time dateTime={article.publishedAt}>
                          {article.publishedAt}
                        </time>
                        <span>{article.readTime}</span>
                      </div>
                      <h3 className="text-xl font-medium text-zinc-950 group-hover:text-zinc-700">
                        {article.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                        {article.description}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900">
                      Read guide
                      <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}

        <nav aria-label="Related resources" className="flex flex-wrap gap-5 border-t border-zinc-200 pt-8 text-sm font-medium underline underline-offset-4">
          <Link href="/pricing">View website packages</Link>
          <Link href="/services">Explore services</Link>
          <Link href="/portfolio">View portfolio</Link>
          <Link href="/faq">Project FAQs</Link>
          <Link href="/contact">Contact TNWebz</Link>
        </nav>
      </div>
    </StudioPage>
  );
}
