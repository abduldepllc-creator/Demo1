import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { Confetti } from "@/components/effects/confetti";
import { OrderDetails } from "@/components/order/order-details";
import { getOrder } from "@/lib/data/orders";

type Props = { params: Promise<{ token: string }> };

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false },
  // The address contains the order's secret, so never pass it to other sites.
  referrer: "no-referrer",
};

async function OrderContent({ params }: Props) {
  await connection();
  const { token } = await params;
  const order = z.uuid().safeParse(token).success ? await getOrder(token) : null;
  if (!order) notFound();
  return (
    <>
      <Confetti />
      <svg
        viewBox="0 0 52 52"
        aria-hidden
        className="animate-rise mb-5 size-20 rounded-full bg-success text-white"
      >
        <path
          d="M15 27l8 8 15-17"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="draw-check"
        />
      </svg>
      <h1 className="text-4xl font-semibold italic sm:text-5xl">Thank you, {order.customerName}</h1>
      <p className="mt-2 mb-8 text-lg text-muted">
        We have your order and will call you to confirm it before we send it. Keep the order number to track
        it later.
      </p>
      <OrderDetails order={order} />
      <Link href="/products" className="btn btn-dark mt-8">
        Continue shopping
      </Link>
    </>
  );
}

export default function OrderPage(props: Props) {
  return (
    <div className="container-page pt-12">
      <div className="mx-auto max-w-3xl">
        <Suspense fallback={<div className="skeleton h-96" role="status" aria-label="Loading your order" />}>
          <OrderContent {...props} />
        </Suspense>
      </div>
    </div>
  );
}
