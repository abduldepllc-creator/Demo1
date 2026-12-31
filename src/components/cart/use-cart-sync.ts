"use client";

import { useEffect } from "react";
import { fetchCartVariants } from "@/actions/cart";
import { useCart } from "@/stores/cart";

export async function syncCart() {
  const ids = useCart.getState().lines.map((line) => line.variantId);
  if (ids.length > 0) useCart.getState().sync(await fetchCartVariants(ids), ids);
}

/** Refreshes saved prices and stock when a cart page opens. */
export function useCartSync() {
  const ready = useCart((state) => state.ready);
  useEffect(() => {
    // Offline is fine here: the server checks everything again at checkout.
    if (ready) syncCart().catch(() => {});
  }, [ready]);
}
