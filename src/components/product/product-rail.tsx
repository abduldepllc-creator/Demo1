"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import type { ProductCardData } from "@/types";
import { ProductCard } from "./product-card";

/** One row of products that swipes on phones and has arrows on computers. */
export function ProductRail({ products, label }: { products: ProductCardData[]; label: string }) {
  const rail = useRef<HTMLUListElement>(null);
  const move = (direction: 1 | -1) =>
    rail.current?.scrollBy({ left: direction * rail.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow =
    "absolute top-[38%] z-20 hidden size-12 items-center justify-center rounded-full bg-white text-navy-900 opacity-0 shadow-lg transition group-hover/rail:opacity-100 hover:bg-orange-500 focus-visible:opacity-100 lg:flex";
  return (
    <div className="group/rail relative">
      <ul ref={rail} aria-label={label} className="rail">
        {products.map((product) => (
          <li key={product.id} className="flex">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
      <button type="button" aria-label="Scroll back" onClick={() => move(-1)} className={`${arrow} -left-4`}>
        <ChevronLeft aria-hidden />
      </button>
      <button type="button" aria-label="Scroll on" onClick={() => move(1)} className={`${arrow} -right-4`}>
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}
