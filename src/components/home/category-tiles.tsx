import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/types";

/** Wraps to as many rows as there are categories. */
export function CategoryTiles({ categories }: { categories: Category[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:gap-4">
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href={`/category/${category.slug}`}
            className="group flex h-full flex-col rounded-xl bg-surface p-3 text-center transition-colors hover:bg-navy-900 hover:text-white"
          >
            <span className="relative mx-auto block aspect-square w-full max-w-36">
              {category.imageUrl && (
                <Image
                  src={category.imageUrl}
                  alt=""
                  fill
                  sizes="144px"
                  className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                />
              )}
            </span>
            <span className="pt-2 pb-1 leading-tight font-semibold">{category.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
