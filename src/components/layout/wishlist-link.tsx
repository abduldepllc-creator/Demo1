"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { CountBadge } from "@/components/ui/count-badge";
import { useWishlist } from "@/stores/wishlist";

export function WishlistLink() {
  const count = useWishlist((state) => state.slugs.length);
  return (
    <Link href="/wishlist" className="icon-btn relative" aria-label={`Wishlist, ${count} saved`}>
      <Heart aria-hidden className="size-6" />
      <CountBadge count={count} />
    </Link>
  );
}
