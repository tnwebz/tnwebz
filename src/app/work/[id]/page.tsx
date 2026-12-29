import { Metadata } from "next";
import { clients } from "@/lib/data";
import { CASE_STUDIES } from "@/lib/case-studies";
import { WorkDetailClient } from "@/components/sections/work-detail-client";
import { CaseStudyDetails } from "@/components/sections/case-study-details";
import {
  generateCreativeWorkSchema,
  generateBreadcrumbSchema,
  generateFAQSchema,
} from "@/lib/seo-utils";
import { fetchProjectById } from "@/lib/projects-service";

export const dynamicParams = true;

export async function generateStaticParams() {
  return clients.map((client) => ({
    id: client.id,
  }));
}

// SEO metadata for each portfolio project
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  let client = clients.find((c) => c.id === id);

  if (!client) {
    client = (await fetchProjectById(id)) || undefined;
  }

  if (!client) return { title: "Project Not Found" };

  const title = client.websiteName || client.title;
  const description = client.websiteDescription || client.description;
  const image = client.insideImage || client.image;

  return {
    title: `${title} — Website Project`,
    description: `${description} View this website development project by TNWebz, serving Chengalpattu and Chennai.`,
    alternates: {
      canonical: `https://tnwebz.com/work/${client.id}`,
    },
    openGraph: {
      title: `${title} — Website Project | TNWebz`,
      description: description,
      url: `https://tnwebz.com/work/${client.id}`,
      siteName: "TNWebz",
      locale: "en_IN",
      type: "article",
      images: image
        ? [
            {
              url: image.startsWith("http") ? image : `https://tnwebz.com${image}`,
              alt: `${title} website screenshot`,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — Website Project | TNWebz`,
      description: description,
    },
  };
}

export default async function WorkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let client = clients.find((c) => c.id === id);

  if (!client) {
    client = (await fetchProjectById(id)) || undefined;
  }

  // Structured data for the portfolio project
  const title = client?.websiteName || client?.title || "";
  const description = client?.websiteDescription || client?.description || "";
  const projectImage = client?.insideImage || client?.image || "";
  const fullImageUrl = projectImage.startsWith("http")
    ? projectImage
    : `https://tnwebz.com${projectImage}`;

  const study = client ? CASE_STUDIES[client.id] : undefined;

  const creativeWorkSchema = client
    ? generateCreativeWorkSchema({
        name: title,
        description: description,
        url: `https://tnwebz.com/work/${client.id}`,
        projectUrl: client.websiteUrl,
        image: fullImageUrl,
        genre: client.industry || client.category,
      })
    : null;

  const breadcrumbSchema = client
    ? generateBreadcrumbSchema([
        { name: "Home", url: "https://tnwebz.com" },
        { name: "Portfolio", url: "https://tnwebz.com/portfolio" },
        { name: title, url: `https://tnwebz.com/work/${client.id}` },
      ])
    : null;

  const faqSchema =
    study && study.faqs.length > 0 ? generateFAQSchema(study.faqs) : null;

  const schemas = [creativeWorkSchema, breadcrumbSchema, faqSchema].filter(Boolean);

  return (
    <>
      {schemas.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schemas).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <WorkDetailClient client={client} projectId={id} />
      {client && study && <CaseStudyDetails project={client} study={study} />}
    </>
  );
}
