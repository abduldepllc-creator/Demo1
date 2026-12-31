"use client";

import { useEffect, useState } from "react";
import { fetchProductCards } from "@/actions/cart";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { useWishlist } from "@/stores/wishlist";
import type { ProductCardData } from "@/types";

export function WishlistView() {
  const { slugs, ready } = useWishlist();
  const [products, setProducts] = useState<ProductCardData[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    // Loaded once; removing a product only hides it, so nothing is fetched again.
    fetchProductCards(useWishlist.getState().slugs)
      .then(setProducts)
      .catch(() => setFailed(true));
  }, [ready]);

  if (failed) return <p role="alert">Your wishlist did not load. Refresh the page to try again.</p>;
  if (!products) return <ProductGridSkeleton count={4} />;
  const saved = products.filter((product) => slugs.includes(product.slug));
  if (saved.length === 0) {
    return <EmptyState title="Nothing saved yet" text="Tap the heart on a product to keep it here." />;
  }
  return <ProductGrid products={saved} />;
}
