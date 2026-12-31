"use client";

import { Check, LoaderCircle, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { fetchCartVariants } from "@/actions/cart";
import type { ProductCardData } from "@/types";
import { useCart } from "@/stores/cart";

/** Adds straight to the cart when the product has no size or colour to choose. */
export function QuickAdd({ product }: { product: ProductCardData }) {
  const add = useCart((state) => state.add);
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<"idle" | "added" | "failed">("idle");
  const variantId = product.singleVariantId;
  if (!variantId || !product.inStock) return null;

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={
        state === "failed" ? `${product.name} could not be added, try again` : `Add ${product.name} to cart`
      }
      onClick={() =>
        startTransition(async () => {
          try {
            const [variant] = await fetchCartVariants([variantId]);
            if (!variant || variant.stock < 1) return setState("failed");
            add(variant);
            setState("added");
          } catch {
            setState("failed");
          }
        })
      }
      className={`relative z-10 flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
        state === "failed" ? "bg-danger text-white" : "bg-navy-900 text-white hover:bg-orange-500 hover:text-navy-950"
      }`}
    >
      {pending ? (
        <LoaderCircle aria-hidden className="size-5 animate-spin" />
      ) : state === "added" ? (
        <Check aria-hidden className="size-5" />
      ) : (
        <Plus aria-hidden className="size-5" />
      )}
    </button>
  );
}
