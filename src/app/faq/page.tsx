import Link from "next/link";
import { StudioPage } from "@/components/studio-page";
import { ProjectFaqs } from "@/components/sections/project-faqs";
import { generateFAQSchema } from "@/lib/seo-utils";

import { pageMetadata } from "@/lib/seo-utils";

export const metadata = pageMetadata(
  "Website, App and Software Project FAQs",
  "Find answers about choosing a development service, preparing a brief, comparing project examples and requesting a TNWebz estimate.",
  "/faq",
);

const questions = [
  { question: "What should I send to get a website estimate?", answer: "Share the pages you need, an existing website if you have one, and the main action visitors should take. Mention who will supply the copy and images, along with any deadline or booking and payment requirements." },
  { question: "Should I start with a website, a mobile app or custom software?", answer: "A website suits public information, product browsing and enquiries. A mobile app may fit repeat tasks that use phone features. Custom software is worth discussing when staff need to share records, apply business rules or move work between systems." },
  { question: "How are cost and timing agreed?", answer: "The scope depends on content, user roles, integrations and the features needed for launch. Tell TNWebz which features are essential and which can wait so the studio can prepare a project-specific estimate." },
  { question: "Can I see examples before enquiring?", answer: "Yes. The TNWebz portfolio includes photography, fitness and online retail websites. Choose a project to review its design and visit the linked site." },
  { question: "Which areas does TNWebz serve?", answer: "TNWebz serves businesses in Chengalpattu district and Chennai. The service-area directory includes Maraimalai Nagar, Guduvancheri, Tambaram and other locations. Include your locality in your enquiry to discuss arrangements." },
];

export default function FaqPage() {
  return (
    <StudioPage label="FAQ" title="Questions about starting a development project" intro="Use these answers to choose a service, review examples and prepare the information TNWebz needs for an estimate.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(generateFAQSchema(questions)).replace(/</g, "\\u003c") }} />
      <ProjectFaqs faqs={questions} />
      <nav aria-label="Project resources" className="mt-8 flex flex-wrap gap-5 underline underline-offset-4">
        <Link href="/services">Compare services</Link>
        <Link href="/portfolio">Browse the portfolio</Link>
        <Link href="/locations">Find your service area</Link>
        <Link href="/contact">Ask a project question</Link>
      </nav>
    </StudioPage>
  );
}
