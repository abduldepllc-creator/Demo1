import type { Metadata } from "next";
import { PageHero } from "@/components/ui/page-hero";
import { WishlistView } from "@/components/wishlist/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <>
      <PageHero title="Wishlist" text="Products you saved for later." crumbs={[{ label: "Wishlist" }]} />
      <div className="container-page">
        <WishlistView />
      </div>
    </>
  );
}
