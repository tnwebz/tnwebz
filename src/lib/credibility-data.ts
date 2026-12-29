// src/lib/credibility-data.ts
// Owner-provided, verified founder profile and dated Google review snapshot (2026-12-29).
// Do not add unverified experience counts, certifications, or self-serving AggregateRating schema.

export const FOUNDER_PROFILE = {
  id: "https://tnwebz.com/#founder",
  name: "Nithish S S",
  designation: "Founder & Full-Stack Developer",
  company: "TNWebz",
  photo: "/nithish-ss-tnwebz-founder.webp",
  photoAlt: "Nithish S S, Founder & Full-Stack Developer at TNWebz",
  education:
    "Pursuing Computer Science and Engineering at St. Joseph's College of Engineering",
  expertise: [
    "React",
    "Next.js",
    "TypeScript",
    "Full-stack development",
    "Software architecture",
    "UI/UX development",
  ],
  bioParagraphs: [
    "Nithish S S is the founder and full-stack developer behind TNWebz, a digital development studio serving businesses across Chengalpattu and Chennai.",
    "With a background in Computer Science and Engineering, he focuses on developing responsive websites, scalable web applications, e-commerce platforms and customized business software using modern technologies.",
    "His approach combines software architecture, UI/UX design and practical business requirements to create visually engaging, functional and maintainable digital solutions.",
  ],
  shortBio:
    "Nithish S S is the founder and full-stack developer behind TNWebz, focused on responsive websites, scalable web applications, e-commerce platforms and custom business software for businesses across Chengalpattu and Chennai.",
  links: {
    portfolio: "https://ss.tnwebz.com",
    linkedin: "https://www.linkedin.com/in/nithish-s-s-81a0212a5/",
    github: "https://github.com/NITHISH0728",
  },
} as const;

export const FOUNDER_PERSON_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": FOUNDER_PROFILE.id,
  name: FOUNDER_PROFILE.name,
  jobTitle: FOUNDER_PROFILE.designation,
  image: `https://tnwebz.com${FOUNDER_PROFILE.photo}`,
  url: FOUNDER_PROFILE.links.portfolio,
  worksFor: { "@id": "https://tnwebz.com/#organization" },
  alumniOf: {
    "@type": "CollegeOrUniversity",
    name: "St. Joseph's College of Engineering",
  },
  knowsAbout: [
    "React",
    "Next.js",
    "TypeScript",
    "Full-stack development",
    "Software architecture",
    "UI/UX development",
  ],
  sameAs: [
    FOUNDER_PROFILE.links.portfolio,
    FOUNDER_PROFILE.links.linkedin,
    FOUNDER_PROFILE.links.github,
  ],
};

export interface VerifiedReview {
  id: string;
  customerName: string;
  reviewText?: string;
  label?: string;
  rating: number;
  source: string;
}

export const GOOGLE_REVIEWS_SNAPSHOT = {
  rating: "5.0",
  totalReviews: 6,
  snapshotDate: "2026-12-29",
  writeReviewUrl: "https://g.page/r/CdB2s_eGsEFiEBM/review",
} as const;

export const VERIFIED_GOOGLE_REVIEWS: VerifiedReview[] = [
  {
    id: "santhosh-d",
    customerName: "Santhosh D",
    reviewText:
      "We at Nestovilla resort, Kottaikadu, ECR are excited and very satisfied with the launch of our new website…",
    label: "Review excerpt",
    rating: 5,
    source: "Google",
  },
  {
    id: "sathya-studio",
    customerName: "Sathya studio",
    reviewText:
      "They built us a custom, lightning-fast portfolio that showcases our high-resolution images perfectly without any lagging.",
    label: "Review excerpt",
    rating: 5,
    source: "Google",
  },
  {
    id: "shanmugavelan-velan",
    customerName: "shanmugavelan velan",
    reviewText: "Excellent work and service",
    label: "Review excerpt",
    rating: 5,
    source: "Google",
  },
  {
    id: "new-member",
    customerName: "New Member",
    reviewText: "TNWebz is an outstanding technical partner.",
    label: "Review excerpt",
    rating: 5,
    source: "Google",
  },
  {
    id: "shamir-ahamathin",
    customerName: "Shamir Ahamathin",
    reviewText:
      "They know how to build advanced, highly functional tech, not just basic websites. Outstanding problem solvers!",
    label: "Review excerpt",
    rating: 5,
    source: "Google",
  },
  {
    id: "vengat-prabha",
    customerName: "vengat prabha",
    label: "Rating only (no written review)",
    rating: 5,
    source: "Google",
  },
];
