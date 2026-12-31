import type { Metadata } from "next";
import { WishlistView } from "@/components/wishlist/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="container-page pt-10">
      <h1 className="mb-8 text-4xl font-semibold">Wishlist</h1>
      <WishlistView />
    </div>
  );
}
