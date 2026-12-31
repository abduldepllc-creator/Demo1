import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { Confetti } from "@/components/effects/confetti";
import { CancelOrder, CopyButton } from "@/components/order/order-buttons";
import { OrderDetails } from "@/components/order/order-details";
import { OrderLive } from "@/components/order/order-live";
import { paymentLabels } from "@/config/payments";
import { WhatsAppLink } from "@/components/ui/whatsapp";
import { getStoreSettings } from "@/lib/data/catalog";
import { getOrder } from "@/lib/data/orders";
import type { OrderStatus } from "@/types";
import { formatPrice } from "@/lib/utils";
import { orderMessage, paymentMessage } from "@/lib/whatsapp";

const headings: Record<OrderStatus, string> = {
  pending: "Thank you",
  confirmed: "Your order is confirmed",
  shipped: "Your order is on its way",
  delivered: "Your order has arrived",
  cancelled: "Your order is cancelled",
};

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
  const [order, { whatsapp, payments }] = await Promise.all([
    z.uuid().safeParse(token).success ? getOrder(token) : null,
    getStoreSettings(),
  ]);
  if (!order) notFound();
  const isNew = order.status === "pending";
  const account = order.paymentMethod === "cod" ? null : payments[order.paymentMethod];
  const mustPay = order.paymentMethod !== "cod" && order.paymentStatus === "unpaid" && order.status !== "cancelled";
  const sendIt = whatsapp && order.channel === "whatsapp" && isNew;
  return (
    <>
      <Confetti />
      {order.status !== "cancelled" && (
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
      )}
      <h1 className="text-4xl font-semibold italic sm:text-5xl">{headings[order.status]}, {order.customerName}</h1>
      {isNew && (
        <p className="mt-2 text-lg text-muted">
          {sendIt
            ? "Your order is saved. Send it to us on WhatsApp and we will confirm it there."
            : "We have your order and will call you to confirm it before we send it."}{" "}
          Keep the order number to track it later.
        </p>
      )}
      <div className="mt-3 mb-8">
        <OrderLive token={token} updatedAt={order.updatedAt} />
      </div>
      {mustPay && (
        <section className="animate-rise mb-8 rounded-2xl border-2 border-gold-400 bg-gold-400/10 p-5 sm:p-7">
          <h2 className="text-2xl font-semibold">
            Send {formatPrice(order.total)} by {paymentLabels[order.paymentMethod]}
          </h2>
          {account ? (
            <>
              <p className="my-4 rounded-lg bg-white p-4 text-lg font-semibold break-words whitespace-pre-line select-all">
                {account}
              </p>
              <p className="text-muted">
                Write {order.orderNumber} as the reference. We send your order as soon as the money is here.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {whatsapp && (
                  <WhatsAppLink number={whatsapp} message={paymentMessage(order)}>
                    Send payment screenshot
                  </WhatsAppLink>
                )}
                <CopyButton text={account} label="Copy account" />
              </div>
            </>
          ) : (
            <p className="mt-2">We will tell you the account when we call you.</p>
          )}
        </section>
      )}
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
        {isNew && order.paymentStatus === "unpaid" && (
          <CancelOrder token={token} number={order.orderNumber} />
        )}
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
