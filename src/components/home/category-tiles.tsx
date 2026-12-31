import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/types";

/** Wraps to as many rows as there are categories. */
export function CategoryTiles({ categories }: { categories: Category[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] sm:gap-5">
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href={`/category/${category.slug}`}
            className="group relative isolate flex h-full flex-col overflow-hidden rounded-2xl bg-surface p-4 transition duration-300 ease-snap hover:-translate-y-1.5 hover:bg-navy-900 hover:text-white hover:shadow-[0_22px_45px_-18px_rgb(10_26_68/0.6)]"
          >
            <span
              aria-hidden
              className="k-arm absolute inset-0 -z-10 translate-x-3/4 opacity-0 transition duration-500 ease-snap group-hover:translate-x-1/4 group-hover:opacity-100"
            />
            <span className="relative mx-auto block aspect-square w-full max-w-44">
              {category.imageUrl && (
                <Image
                  src={category.imageUrl}
                  alt=""
                  fill
                  sizes="176px"
                  className="object-contain p-2 transition-transform duration-500 ease-snap group-hover:scale-112 group-hover:-rotate-4"
                />
              )}
            </span>
            <span className="mt-2 text-lg leading-tight font-semibold">{category.name}</span>
            <span className="text-sm opacity-75">
              {category.productCount} {category.productCount === 1 ? "product" : "products"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
