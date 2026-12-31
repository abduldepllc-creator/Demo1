import type { Metadata } from "next";
import { TrackOrderForm } from "@/components/order/track-order-form";

export const metadata: Metadata = {
  title: "Track your order",
  description: "See where your K&K Traders order is with your order number and phone number.",
  alternates: { canonical: "/track-order" },
};

export default function TrackOrderPage() {
  return (
    <div className="container-page max-w-3xl pt-10">
      <h1 className="text-4xl font-semibold">Track your order</h1>
      <p className="mt-2 mb-8 text-lg text-muted">
        Enter your order number and the mobile number you ordered with.
      </p>
      <TrackOrderForm />
    </div>
  );
}
