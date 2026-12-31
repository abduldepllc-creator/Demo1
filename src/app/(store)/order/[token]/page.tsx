import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { Confetti } from "@/components/effects/confetti";
import { OrderDetails } from "@/components/order/order-details";
import { WhatsAppLink } from "@/components/ui/whatsapp";
import { getStoreSettings } from "@/lib/data/catalog";
import { getOrder } from "@/lib/data/orders";
import { orderMessage } from "@/lib/whatsapp";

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
  const [order, { whatsapp }] = await Promise.all([
    z.uuid().safeParse(token).success ? getOrder(token) : null,
    getStoreSettings(),
  ]);
  if (!order) notFound();
  const sendIt = whatsapp && order.channel === "whatsapp" && order.status === "pending";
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
        {sendIt
          ? "Your order is saved. Send it to us on WhatsApp and we will confirm it there."
          : "We have your order and will call you to confirm it before we send it."}{" "}
        Keep the order number to track it later.
      </p>
      {sendIt && (
        <section className="animate-rise mb-8 rounded-2xl border-2 border-whatsapp bg-whatsapp/10 p-5 sm:p-7">
          <h2 className="text-2xl font-semibold">One last step</h2>
          <p className="mt-1">The message is ready. Open WhatsApp and press send.</p>
          <WhatsAppLink
            number={whatsapp}
            message={orderMessage(order)}
            className="mt-4 min-h-14 w-full px-8 text-lg sm:w-auto"
          >
            Send order on WhatsApp
          </WhatsAppLink>
        </section>
      )}
      <OrderDetails order={order} />
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/products" className="btn btn-dark">
          Continue shopping
        </Link>
        {whatsapp && !sendIt && (
          <WhatsAppLink number={whatsapp} message={orderMessage(order)}>
            Ask about this order
          </WhatsAppLink>
        )}
      </div>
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
