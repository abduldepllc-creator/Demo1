"use client";

import { Check, LoaderCircle, Plus, SlidersHorizontal } from "lucide-react";
import { useState, useTransition } from "react";
import { fetchCartVariants } from "@/actions/cart";
import { useCart } from "@/stores/cart";
import { useUi } from "@/stores/ui";
import type { ProductCardData } from "@/types";

const button =
  "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-lg transition active:scale-90";

/** Adds straight to the cart, or opens the quick view when there is something to choose. */
export function QuickAdd({ product }: { product: ProductCardData }) {
  const add = useCart((state) => state.add);
  const setQuickView = useUi((state) => state.setQuickView);
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<"idle" | "added" | "failed">("idle");
  const variantId = product.singleVariantId;
  if (!product.inStock) return null;
  if (!variantId) {
    return (
      <button
        type="button"
        aria-label={`Choose options for ${product.name}`}
        onClick={() => setQuickView(product.slug)}
        className={`${button} border border-line hover:border-navy-900 hover:bg-navy-900 hover:text-white`}
      >
        <SlidersHorizontal aria-hidden className="size-5" />
      </button>
    );
  }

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
      className={`${button} ${
        state === "failed"
          ? "bg-danger text-white"
          : "bg-navy-900 text-white hover:bg-orange-500 hover:text-navy-950"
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
