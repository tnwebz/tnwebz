import { Metadata } from "next";
import { clients } from "@/lib/data";
import { WorkDetailClient } from "@/components/sections/work-detail-client";
import { generateCreativeWorkSchema, generateBreadcrumbSchema } from "@/lib/seo-utils";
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

  if (!client) return { title: "Project Not Found — TNWebz" };

  const title = client.websiteName || client.title;
  const description = client.websiteDescription || client.description;
  const image = client.insideImage || client.image;

  return {
    title: `${title} — Website Project by TNWebz`,
    description: `${description} View this website development project by TNWebz, a web development studio in Chennai.`,
    alternates: {
      canonical: `https://tnwebz.com/work/${client.id}`,
    },
    openGraph: {
      title: `${title} — Website Project by TNWebz`,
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
      title: `${title} — Website Project by TNWebz`,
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

  const creativeWorkSchema = client
    ? generateCreativeWorkSchema({
        name: title,
        description: description,
        url: `https://tnwebz.com/work/${client.id}`,
        projectUrl: client.websiteUrl,
        image: fullImageUrl,
      })
    : null;

  const breadcrumbSchema = client
    ? generateBreadcrumbSchema([
        { name: "Home", url: "https://tnwebz.com" },
        { name: "Portfolio", url: "https://tnwebz.com/#portfolio" },
        { name: title, url: `https://tnwebz.com/work/${client.id}` },
      ])
    : null;

  return (
    <>
      {creativeWorkSchema && breadcrumbSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([creativeWorkSchema, breadcrumbSchema]),
          }}
        />
      )}
      <WorkDetailClient client={client} projectId={id} />
    </>
  );
}
