import Link from "next/link";
import { ProductRail } from "@/components/product/product-rail";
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
    <section className="offscreen reveal mt-14 sm:mt-20">
      <div className="container-page">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-3xl font-semibold italic sm:text-4xl">{title}</h2>
        <Link href={href} className="link">
          {linkLabel}
        </Link>
      </div>
      <ProductRail products={products} label={title} />
      </div>
    </section>
  );
}
