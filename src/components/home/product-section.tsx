import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";
import type { ProductCardData } from "@/types";

export function ProductSection({
  title,
  href,
  linkLabel,
  products,
}: {
  title: string;
  href: string;
  linkLabel: string;
  products: ProductCardData[];
}) {
  if (products.length === 0) return null;
  return (
    <section className="container-page mt-16 sm:mt-20">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-3xl font-semibold">{title}</h2>
        <Link href={href} className="link">
          {linkLabel}
        </Link>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}
