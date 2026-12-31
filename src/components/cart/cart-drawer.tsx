"use client";

import Link from "next/link";
import { Drawer } from "@/components/ui/drawer";
import { cartSubtotal, useCart } from "@/stores/cart";
import type { StoreSettings } from "@/types";
import { CartLineItem } from "./cart-line";
import { CartTotals } from "./cart-totals";
import { CartWhatsApp } from "./cart-whatsapp";

export function CartDrawer({ settings }: { settings: StoreSettings }) {
  const { lines, isOpen, setOpen } = useCart();
  const close = () => setOpen(false);
  return (
    <Drawer open={isOpen} onClose={close} title="Your cart" side="right">
      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <p className="text-lg">Your cart is empty.</p>
          <Link href="/products" onClick={close} className="btn btn-dark mt-4">
            Shop all products
          </Link>
        </div>
      ) : (
        <>
          <ul className="flex-1 overflow-y-auto px-5">
            {lines.map((line) => (
              <CartLineItem key={line.variantId} line={line} onNavigate={close} />
            ))}
          </ul>
          <div className="border-t border-line p-5">
            <CartTotals subtotal={cartSubtotal(lines)} settings={settings} />
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Link href="/cart" onClick={close} className="btn btn-outline">
                View cart
              </Link>
              <Link href="/checkout" onClick={close} className="btn btn-primary">
                Checkout
              </Link>
            </div>
            <CartWhatsApp settings={settings} className="mt-3 w-full" />
          </div>
        </>
      )}
    </Drawer>
  );
}
