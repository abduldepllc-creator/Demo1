"use client";

import { Heart } from "lucide-react";
import { useWishlist } from "@/stores/wishlist";

export function WishlistButton({
  slug,
  name,
  className = "",
}: {
  slug: string;
  name: string;
  className?: string;
}) {
  const saved = useWishlist((state) => state.slugs.includes(slug));
  const toggle = useWishlist((state) => state.toggle);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${name} to wishlist`}
      onClick={() => toggle(slug)}
      className={`icon-btn text-muted hover:bg-white hover:text-orange-700 ${className}`}
    >
      <Heart aria-hidden className={`size-5 ${saved ? "fill-orange-500 text-orange-500" : ""}`} />
    </button>
  );
}
