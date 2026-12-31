import type { Metadata } from "next";
import { MyOrders } from "@/components/order/my-orders";
import { TrackOrderForm } from "@/components/order/track-order-form";
import { PageHero } from "@/components/ui/page-hero";

export const metadata: Metadata = {
  title: "Track your order",
  description: "See where your K&K Traders order is with your order number and phone number.",
  alternates: { canonical: "/track-order" },
};

export default function TrackOrderPage() {
  return (
    <>
      <PageHero
        title="Track your order"
        text="Enter your order number and the mobile number you ordered with."
        crumbs={[{ label: "Track your order" }]}
      />
      <div className="container-page">
        <div className="mx-auto max-w-3xl">
          <MyOrders />
          <TrackOrderForm />
        </div>
      </div>
    </>
  );
}
