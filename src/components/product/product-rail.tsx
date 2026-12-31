import type { ProductCardData } from "@/types";
import { ProductCard } from "./product-card";
import { RailScroller } from "./rail-scroller";

/** One row of products that swipes on phones and has arrows on computers. */
export function ProductRail({ products, label }: { products: ProductCardData[]; label: string }) {
  return (
    <RailScroller label={label}>
      {products.map((product) => (
        <li key={product.id} className="flex">
          <ProductCard product={product} />
        </li>
      ))}
    </RailScroller>
  );
}
