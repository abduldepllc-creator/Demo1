import { BadgeCheck } from "lucide-react";
import { Stars } from "@/components/ui/stars";
import { site } from "@/config/site";
import type { Product, Review } from "@/types";
import { ReviewForm } from "./review-form";

export function ReviewsSection({ product, reviews }: { product: Product; reviews: Review[] }) {
  return (
    <section id="reviews" className="container-page reveal mt-16">
      <div className="grid gap-10 border-t border-line pt-10 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
        <div>
          <h2 className="text-3xl font-semibold italic">Reviews</h2>
          {product.rating !== null ? (
            <p className="my-4 flex items-center gap-4">
              <span className="font-display text-5xl font-semibold">{product.rating.toFixed(1)}</span>
              <span>
                <Stars rating={product.rating} className="size-6" />
                <span className="block text-muted">
                  {product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"}
                </span>
              </span>
            </p>
          ) : (
            <p className="my-4 text-lg text-muted">No reviews yet. Tell others what you think.</p>
          )}
          <ReviewForm slug={product.slug} />
        </div>
        <ul className="divide-y divide-line">
          {reviews.map((review) => (
            <li key={review.id} className="py-6 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars rating={review.rating} />
                <strong>{review.name}</strong>
                {review.verified && (
                  <span className="flex items-center gap-1 text-sm font-medium text-success">
                    <BadgeCheck aria-hidden className="size-4" /> Bought here
                  </span>
                )}
                <time dateTime={review.createdAt} className="ml-auto text-sm text-muted">
                  {new Date(review.createdAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "Asia/Karachi",
                  })}
                </time>
              </div>
              <p className="mt-2 max-w-prose whitespace-pre-line">{review.comment}</p>
              {review.reply && (
                <p className="mt-3 rounded-lg bg-surface p-4 text-sm whitespace-pre-line">
                  <strong className="block">{site.name} replied</strong>
                  {review.reply}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
