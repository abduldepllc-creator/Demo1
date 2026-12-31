"use client";

import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { cartHasProblem, cartSubtotal, useCart } from "@/stores/cart";
import type { StoreSettings } from "@/types";
import { CartLineItem } from "./cart-line";
import { CartTotals } from "./cart-totals";
import { CartWhatsApp } from "./cart-whatsapp";
import { useCartSync } from "./use-cart-sync";

export function CartView({ settings }: { settings: StoreSettings }) {
  useCartSync();
  const { lines, ready } = useCart();
  if (!ready) return <div className="skeleton h-80" />;
  if (lines.length === 0) {
    return <EmptyState title="Your cart is empty" text="Products you add will wait for you here." />;
  }
  const problem = cartHasProblem(lines);
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
      <ul className="border-t border-line">
        {lines.map((line) => (
          <CartLineItem key={line.variantId} line={line} />
        ))}
      </ul>
      <div className="rounded-2xl bg-surface p-6 lg:sticky lg:top-44">
        <CartTotals subtotal={cartSubtotal(lines)} settings={settings} />
        {problem ? (
          <p className="mt-5 font-medium text-danger">Fix the marked products to continue.</p>
        ) : (
          <>
            <Link href="/checkout" className="btn btn-primary mt-5 min-h-12 w-full">
              Checkout
            </Link>
            <CartWhatsApp settings={settings} className="mt-3 min-h-12 w-full" />
          </>
        )}
        <Link href="/products" className="link mt-4 block text-center">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
