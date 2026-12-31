import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ProductCard } from "@/components/product/product-card";
import type { Category, ProductCardData } from "@/types";

const looks = [
  { panel: "on-navy bg-navy-900 text-white", arm: "k-arm", arrow: "bg-orange-500 text-navy-950" },
  {
    panel: "bg-linear-to-br from-gold-400 to-orange-500 text-navy-950",
    arm: "k-arm-navy opacity-90",
    arrow: "bg-navy-900 text-white",
  },
  { panel: "bg-surface text-ink", arm: "k-arm", arrow: "bg-navy-900 text-white" },
];

/** A main category as a coloured panel with a few of its products. The colours
 *  and, on wide screens, the side of the panel change from one to the next. */
export function CategoryFeature({
  category,
  products,
  index,
}: {
  category: Category;
  products: ProductCardData[];
  index: number;
}) {
  if (products.length === 0) return null;
  const look = looks[index % looks.length];
  const image = category.imageUrl ?? products[0].images[0]?.url;
  return (
    <section
      aria-label={category.name}
      className={`offscreen reveal container-page mt-14 grid [contain-intrinsic-size:auto_52rem] md:[contain-intrinsic-size:auto_37rem] xl:[contain-intrinsic-size:auto_22rem] gap-4 sm:mt-20 sm:gap-5 ${index % 2 ? "xl:grid-cols-[2.4fr_1fr]" : "xl:grid-cols-[1fr_2.4fr]"}`}
    >
      <Link
        href={`/category/${category.slug}`}
        className={`group relative isolate flex min-h-48 overflow-hidden rounded-3xl p-6 sm:min-h-60 sm:p-8 xl:flex-col ${look.panel} ${index % 2 ? "xl:order-last" : ""}`}
      >
        <span aria-hidden className={`${look.arm} absolute inset-y-0 right-0 -z-10 w-3/5 xl:top-1/3 xl:w-full`} />
        <div className="flex max-w-[55%] flex-col items-start xl:max-w-none">
          <h2 className="text-3xl leading-tight font-semibold italic sm:text-4xl">{category.name}</h2>
          <p className="mt-1 opacity-85">
            {category.productCount} {category.productCount === 1 ? "product" : "products"}
          </p>
          <span
            className={`mt-5 flex size-12 items-center justify-center rounded-full transition-transform duration-300 ease-snap group-hover:translate-x-2 ${look.arrow}`}
          >
            <ArrowRight aria-hidden className="size-6" />
          </span>
        </div>
        {image && (
          <span className="absolute inset-y-4 right-4 w-[42%] transition-transform duration-500 ease-snap group-hover:scale-106 xl:inset-x-6 xl:top-auto xl:bottom-5 xl:h-[52%] xl:w-auto">
            <Image
              src={image}
              alt=""
              fill
              sizes="(min-width: 1280px) 22vw, 42vw"
              className="object-contain drop-shadow-xl"
            />
          </span>
        )}
      </Link>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
        {products.map((product) => (
          <li key={product.id} className="flex">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
