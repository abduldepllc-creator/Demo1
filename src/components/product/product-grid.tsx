import type { ProductCardData } from "@/types";
import { ProductCard } from "./product-card";

export const gridClass = "grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4";

export function ProductGrid({
  products,
  className = gridClass,
  eagerCount = 0,
}: {
  products: ProductCardData[];
  className?: string;
  /** How many cards are visible without scrolling. */
  eagerCount?: number;
}) {
  return (
    <ul className={className}>
      {products.map((product, index) => (
        <li key={product.id} className="grid">
          <ProductCard product={product} eager={index < eagerCount} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8, className = gridClass }: { count?: number; className?: string }) {
  return (
    <div className={className} role="status" aria-label="Loading products">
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
