import { BadgeCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { RailScroller } from "@/components/product/rail-scroller";
import { Stars } from "@/components/ui/stars";
import type { StoreReview } from "@/types";

/** The newest approved reviews, whatever their rating. */
export function ReviewsRail({ reviews }: { reviews: StoreReview[] }) {
  if (reviews.length < 3) return null;
  return (
    <section className="offscreen reveal mt-14 bg-surface py-12 sm:mt-20 sm:py-16">
      <div className="container-page">
        <h2 className="mb-5 text-3xl font-semibold italic sm:text-4xl">What customers say</h2>
        <RailScroller label="Reviews">
          {reviews.map((review) => (
            <li key={review.id} className="relative flex w-[min(20rem,82vw)] flex-col rounded-2xl bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <Stars rating={review.rating} className="size-5" />
                {review.verified && (
                  <span className="flex items-center gap-1 text-sm font-medium text-success">
                    <BadgeCheck aria-hidden className="size-4" /> Bought here
                  </span>
                )}
              </div>
              <p className="mt-3 line-clamp-5 flex-1">{review.comment}</p>
              <p className="mt-3 font-semibold">{review.name}</p>
              <Link
                href={`/product/${review.product.slug}`}
                className="mt-4 flex items-center gap-3 border-t border-line pt-4 text-sm font-medium text-muted after:absolute after:inset-0 after:rounded-2xl hover:text-navy-700"
              >
                {review.product.image && (
                  <span className="relative size-11 shrink-0 rounded-lg bg-surface">
                    <Image src={review.product.image} alt="" fill sizes="44px" className="object-contain p-1" />
                  </span>
                )}
                {review.product.name}
              </Link>
            </li>
          ))}
        </RailScroller>
      </div>
    </section>
  );
}
