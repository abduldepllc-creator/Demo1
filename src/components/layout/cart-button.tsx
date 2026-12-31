"use client";

import { ShoppingCart } from "lucide-react";
import { CountBadge } from "@/components/ui/count-badge";
import { cartCount, useCart } from "@/stores/cart";

export function CartButton() {
  const count = useCart((state) => cartCount(state.lines));
  const setOpen = useCart((state) => state.setOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="icon-btn relative"
      aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`}
    >
      <ShoppingCart aria-hidden className="size-6" />
      <CountBadge count={count} />
    </button>
  );
}
