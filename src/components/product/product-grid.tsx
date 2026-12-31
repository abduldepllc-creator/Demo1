import type { ProductCardData } from "@/types";
import { ProductCard } from "./product-card";

export function ProductGrid({
  products,
  eagerCount = 0,
}: {
  products: ProductCardData[];
  /** How many cards are visible without scrolling. */
  eagerCount?: number;
}) {
  return (
    <ul className="product-grid">
      {products.map((product, index) => (
        <li key={product.id} className="grid">
          <ProductCard product={product} eager={index < eagerCount} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="product-grid" role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, index) => (
        <div key={index}>
          <div className="skeleton aspect-square rounded-xl" />
          <div className="skeleton mt-3 h-5 w-4/5" />
          <div className="skeleton mt-2 h-6 w-1/2" />
        </div>
      ))}
    </div>
  );
}
