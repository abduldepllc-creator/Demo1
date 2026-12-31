"use client";

import { useEffect, useState } from "react";
import { fetchProductCards } from "@/actions/cart";
import { useRecent } from "@/stores/recent";
import type { ProductCardData } from "@/types";
import { ProductRail } from "./product-rail";

/** Remembers the current product, if any, and shows the ones seen before it. */
export function RecentlyViewed({ current }: { current?: string }) {
  const ready = useRecent((state) => state.ready);
  const [products, setProducts] = useState<ProductCardData[]>([]);

  useEffect(() => {
    if (!ready) return;
    const { slugs, visit } = useRecent.getState();
    const others = slugs.filter((slug) => slug !== current);
    if (current) visit(current);
    if (others.length > 0)
      fetchProductCards(others)
        .then(setProducts)
        .catch(() => {});
  }, [ready, current]);

  if (products.length === 0) return null;
  return (
    <section className="container-page mt-16">
      <h2 className="mb-4 text-3xl font-semibold italic">Recently viewed</h2>
      <ProductRail products={products} label="Recently viewed" />
    </section>
  );
}
