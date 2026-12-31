import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  return (
    <div className="container-page pt-10">
      <h1 className="mb-8 text-4xl font-semibold">Checkout</h1>
      <CheckoutForm settings={await getStoreSettings()} />
    </div>
  );
}
