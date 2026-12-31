"use client";

import { useEffect } from "react";
import { useCart } from "./cart";
import { useOrders } from "./orders";
import { useRecent } from "./recent";
import { useWishlist } from "./wishlist";

/** Loads the saved cart and wishlist, and keeps several open tabs in step. */
export function StoreHydrator() {
  useEffect(() => {
    void useCart.persist.rehydrate();
    void useWishlist.persist.rehydrate();
    void useRecent.persist.rehydrate();
    void useOrders.persist.rehydrate();
    const onStorage = (event: StorageEvent) => {
      if (event.key === "kk-cart") void useCart.persist.rehydrate();
      if (event.key === "kk-wishlist") void useWishlist.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return null;
}
