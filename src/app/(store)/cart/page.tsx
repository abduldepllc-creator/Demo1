import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default async function CartPage() {
  return (
    <div className="container-page pt-10">
      <h1 className="mb-8 text-4xl font-semibold">Your cart</h1>
      <CartView settings={await getStoreSettings()} />
    </div>
  );
}
