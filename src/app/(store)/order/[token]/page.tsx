import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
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
      <h1 className="text-4xl font-semibold">Thank you, {order.customerName}</h1>
      <p className="mt-2 mb-8 text-lg text-muted">
        We have your order and will call you to confirm it before we send it. Keep the order number to track it later.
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
    <div className="container-page max-w-3xl pt-10">
      <Suspense fallback={<div className="skeleton h-96" role="status" aria-label="Loading your order" />}>
        <OrderContent {...props} />
      </Suspense>
    </div>
  );
}
