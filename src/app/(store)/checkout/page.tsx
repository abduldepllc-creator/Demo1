import type { Metadata } from "next";
import { PageHero } from "@/components/ui/page-hero";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  return (
    <>
      <PageHero
        title="Checkout"
        text="Cash on delivery. No account needed."
        crumbs={[{ label: "Checkout" }]}
      />
      <div className="container-page">
        <CheckoutForm settings={await getStoreSettings()} />
      </div>
    </>
  );
}
