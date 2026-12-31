import type { Metadata } from "next";
import { PageHero } from "@/components/ui/page-hero";
import { CartView } from "@/components/cart/cart-view";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default async function CartPage() {
  return (
    <>
      <PageHero title="Your cart" crumbs={[{ label: "Your cart" }]} />
      <div className="container-page">
        <CartView settings={await getStoreSettings()} />
      </div>
    </>
  );
}
