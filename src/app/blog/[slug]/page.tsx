import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getArticleBySlug, getPublishedArticles } from "@/lib/blog-data";
import { getServiceBySlug } from "@/lib/services-data";
import { getLocationBySlug } from "@/lib/location-data";
import { getLivePricingTiers, applyPricingTokens } from "@/lib/pricing-server";
import { ProjectFaqs } from "@/components/sections/project-faqs";
import { generateBreadcrumbSchema, generateFAQSchema } from "@/lib/seo-utils";

export function generateStaticParams() {
  return getPublishedArticles().map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) return { title: "Article Not Found" };

  const tiers = await getLivePricingTiers();
  const title = applyPricingTokens(article.metaTitle, tiers);
  const description = applyPricingTokens(article.description, tiers);

  return {
    title,
    description,
    alternates: { canonical: `https://tnwebz.com/blog/${article.slug}` },
    openGraph: {
      title: `${title} | TNWebz`,
      description,
      url: `https://tnwebz.com/blog/${article.slug}`,
      siteName: "TNWebz",
      locale: "en_IN",
      type: "article",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | TNWebz`,
      description,
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const rawArticle = getArticleBySlug(slug);
  if (!rawArticle) notFound();

  const tiers = await getLivePricingTiers();
  const sync = (t: string) => applyPricingTokens(t, tiers);

  const article = {
    ...rawArticle,
    title: sync(rawArticle.title),
    description: sync(rawArticle.description),
    directAnswer: sync(rawArticle.directAnswer),
    sections: rawArticle.sections.map((s) => ({
      ...s,
      heading: sync(s.heading),
      paragraphs: s.paragraphs.map(sync),
      bullets: s.bullets?.map(sync),
      table: s.table
        ? {
            headers: s.table.headers.map(sync),
            rows: s.table.rows.map((r) => r.map(sync)),
          }
        : undefined,
    })),
    faqs: rawArticle.faqs.map((f) => ({
      question: sync(f.question),
      answer: sync(f.answer),
    })),
  };

  const relatedServices = article.relatedServiceSlugs
    .map((s) => getServiceBySlug(s))
    .filter((s): s is NonNullable<typeof s> => s !== undefined);

  const relatedArticles = article.relatedArticleSlugs
    .map((s) => getArticleBySlug(s))
    .filter((a): a is NonNullable<typeof a> => a !== undefined)
    .map((a) => ({ ...a, title: sync(a.title) }));

  const relatedLocations = (article.relatedLocationSlugs || [])
    .map((s) => getLocationBySlug(s))
    .filter((l): l is NonNullable<typeof l> => l !== undefined);

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.title,
      description: article.description,
      url: `https://tnwebz.com/blog/${article.slug}`,
      mainEntityOfPage: `https://tnwebz.com/blog/${article.slug}`,
      datePublished: article.publishedAt,
      dateModified: article.updatedAt,
      author: { "@id": "https://tnwebz.com/#organization" },
      publisher: { "@id": "https://tnwebz.com/#organization" },
    },
    generateBreadcrumbSchema([
      { name: "Home", url: "https://tnwebz.com" },
      { name: "Blog", url: "https://tnwebz.com/blog" },
      { name: article.title, url: `https://tnwebz.com/blog/${article.slug}` },
    ]),
    ...(article.faqs.length > 0 ? [generateFAQSchema(article.faqs)] : []),
  ];

  return (
    <main className="min-h-screen bg-[#f5f5f3] pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schemas).replace(/</g, "\\u003c"),
        }}
      />

      <article className="max-w-4xl mx-auto px-4 sm:px-8 pt-28 md:pt-36">
        <nav aria-label="Breadcrumb" className="text-sm text-zinc-500 mb-8">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/" className="hover:text-zinc-900">Home</Link></li>
            <li aria-hidden="true" className="text-zinc-300">/</li>
            <li><Link href="/blog" className="hover:text-zinc-900">Blog</Link></li>
            <li aria-hidden="true" className="text-zinc-300">/</li>
            <li className="text-zinc-900 font-medium">{article.title}</li>
          </ol>
        </nav>

        <header className="mb-10">
          <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-zinc-600">
            <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 font-medium">
              {article.category}
            </span>
            <span>By TNWebz</span>
            <time dateTime={article.publishedAt}>Published {article.publishedAt}</time>
            <span>{article.readTime}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-zinc-950 leading-tight">
            {article.title}
          </h1>
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              Quick Answer
            </p>
            <p className="text-base leading-relaxed text-zinc-800">
              {article.directAnswer}
            </p>
          </div>
        </header>

        {/* Table of Contents */}
        {article.sections.length > 1 && (
          <nav aria-label="Table of contents" className="mb-10 rounded-xl border border-zinc-200 bg-white/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
              In This Guide
            </p>
            <ul className="space-y-1.5 text-sm text-zinc-700">
              {article.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="hover:text-zinc-950 underline decoration-zinc-300 underline-offset-4">
                    {s.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* Sections */}
        <div className="space-y-10">
          {article.sections.map((section) => (
            <section key={section.id} id={section.id} className="space-y-4">
              <h2 className="text-2xl font-medium text-zinc-950">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="leading-relaxed text-zinc-700">
                  {p}
                </p>
              ))}
              {section.bullets && (
                <ul className="list-disc space-y-2 pl-5 text-zinc-700 leading-relaxed">
                  {section.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}
              {section.table && (
                <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                  <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-[#f5f5f3]">
                        {section.table.headers.map((h) => (
                          <th key={h} scope="col" className="px-4 py-3 font-semibold text-zinc-900">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200">
                      {section.table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-4 py-3 text-zinc-700">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* FAQs */}
        {article.faqs.length > 0 && (
          <section className="mt-14 border-t border-zinc-200 pt-10">
            <h2 className="text-2xl font-medium text-zinc-950 mb-6">
              Frequently Asked Questions
            </h2>
            <ProjectFaqs faqs={article.faqs} />
          </section>
        )}

        {/* Related Links */}
        <section className="mt-14 grid gap-6 border-t border-zinc-200 pt-10 md:grid-cols-2">
          <div>
            <h2 className="text-lg font-medium text-zinc-950 mb-3">
              Related Services
            </h2>
            <ul className="space-y-2 text-sm">
              {relatedServices.map((svc) => (
                <li key={svc.slug}>
                  <Link href={`/services/${svc.slug}`} className="font-medium text-zinc-800 underline underline-offset-4 hover:text-zinc-950">
                    {svc.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/pricing" className="font-medium text-zinc-800 underline underline-offset-4 hover:text-zinc-950">
                  Compare Website Packages (/pricing)
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-medium text-zinc-950 mb-3">
              Related Guides
            </h2>
            <ul className="space-y-2 text-sm">
              {relatedArticles.map((rel) => (
                <li key={rel.slug}>
                  <Link href={`/blog/${rel.slug}`} className="font-medium text-zinc-800 underline underline-offset-4 hover:text-zinc-950">
                    {rel.title}
                  </Link>
                </li>
              ))}
              {relatedLocations.map((loc) => (
                <li key={loc.slug}>
                  <Link href={`/locations/${loc.slug}`} className="text-zinc-600 underline underline-offset-4 hover:text-zinc-950">
                    Services in {loc.cityName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* CTA */}
        <section className="mt-14 rounded-2xl border border-zinc-200 bg-white p-8 text-center">
          <h2 className="text-2xl font-medium text-zinc-950">
            Discuss Your Project with TNWebz
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Get a clear scope and written quotation for your website, app or custom software.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-4">
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Contact TNWebz <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </article>
    </main>
  );
}
