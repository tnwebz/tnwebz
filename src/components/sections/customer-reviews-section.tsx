import { Star } from "lucide-react";
import {
  GOOGLE_REVIEWS_SNAPSHOT,
  VERIFIED_GOOGLE_REVIEWS,
  type VerifiedReview,
} from "@/lib/credibility-data";

// Renders owner-provided dated Google review snapshot.
// Deliberately does NOT emit self-serving AggregateRating structured data.
export function CustomerReviewsSection({
  reviews = VERIFIED_GOOGLE_REVIEWS,
}: {
  reviews?: VerifiedReview[];
} = {}) {
  if (!reviews.length) {
    return null;
  }

  return (
    <section
      aria-labelledby="reviews-heading"
      className="bg-white px-4 py-20 sm:px-8 md:py-24 lg:px-14 border-t border-zinc-200/60"
    >
      <div className="mx-auto max-w-[90rem]">
        <div className="mb-12 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-medium uppercase tracking-wider text-zinc-600">
              Google Reviews Snapshot
            </p>
            <h2
              id="reviews-heading"
              className="text-3xl font-medium tracking-tight text-zinc-950 md:text-4xl lg:text-5xl"
            >
              What Clients Say
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-zinc-700">
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-950">
                {GOOGLE_REVIEWS_SNAPSHOT.rating}/5
                <span className="inline-flex items-center gap-0.5 ml-1" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} aria-hidden="true" className="h-4 w-4 fill-zinc-950 text-zinc-950" />
                  ))}
                </span>
              </span>
              <span aria-hidden="true">&middot;</span>
              <span>{GOOGLE_REVIEWS_SNAPSHOT.totalReviews} Google reviews</span>
              <span aria-hidden="true">&middot;</span>
              <span className="text-zinc-500">
                Snapshot dated {GOOGLE_REVIEWS_SNAPSHOT.snapshotDate}
              </span>
            </div>
          </div>

          <a
            href={GOOGLE_REVIEWS_SNAPSHOT.writeReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-medium text-zinc-900 transition-colors hover:border-zinc-950"
          >
            Write a Google Review
          </a>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-[#f5f5f3]/60 p-6"
            >
              <div>
                <div className="mb-3 flex items-center gap-0.5 text-zinc-950" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: review.rating }).map((_, i) => (
                    <Star key={i} aria-hidden="true" className="h-4 w-4 fill-current" />
                  ))}
                </div>
                {review.reviewText ? (
                  <p className="text-sm leading-relaxed text-zinc-700">
                    &ldquo;{review.reviewText}&rdquo;
                  </p>
                ) : (
                  <p className="text-sm italic text-zinc-500">
                    {review.label || "Rating only"}
                  </p>
                )}
              </div>
              <footer className="mt-5 border-t border-zinc-200 pt-4 text-sm">
                <p className="font-medium text-zinc-950">{review.customerName}</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {review.source}
                  {review.reviewText && review.label ? ` · ${review.label}` : ""}
                </p>
              </footer>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
