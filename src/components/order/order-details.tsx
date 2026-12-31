import { ClipboardCheck, ExternalLink, PackageCheck, PhoneCall, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { paymentLabels } from "@/config/payments";
import { formatOptions, formatPrice } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";
import { OrderAgain } from "./order-buttons";

const steps: { status: OrderStatus; label: string; icon: typeof Truck }[] = [
  { status: "pending", label: "Received", icon: ClipboardCheck },
  { status: "confirmed", label: "Confirmed", icon: PhoneCall },
  { status: "shipped", label: "On its way", icon: Truck },
  { status: "delivered", label: "Delivered", icon: PackageCheck },
];

const moment = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Karachi",
});

function OrderProgress({ order: { status, history, cancelledBy } }: { order: Order }) {
  /** When this happened last. A step can be taken back and repeated. */
  const timeOf = (event: OrderStatus) => {
    const found = history.findLast((entry) => entry.event === event);
    return found && moment.format(new Date(found.at));
  };
  if (status === "cancelled") {
    return (
      <p className="rounded-lg bg-danger/10 p-4 font-semibold text-danger">
        {cancelledBy === "customer" ? "You cancelled this order" : "This order was cancelled"} on{" "}
        {timeOf("cancelled")}.
      </p>
    );
  }
  const current = steps.findIndex((step) => step.status === status);
  return (
    <ol className="relative grid grid-cols-4">
      <li
        aria-hidden
        className="absolute top-6 right-[12.5%] left-[12.5%] h-1 overflow-hidden rounded-full bg-line"
      >
        <span
          className="block h-full bg-linear-to-r from-orange-500 to-gold-400"
          style={{ width: `${(current / (steps.length - 1)) * 100}%` }}
        />
      </li>
      {steps.map(({ status: step, label, icon: Icon }, index) => (
        <li
          key={step}
          aria-current={index === current ? "step" : undefined}
          className={`relative flex flex-col items-center gap-2 text-center text-sm sm:text-base ${index <= current ? "font-semibold" : "text-muted"}`}
        >
          <span
            className={`flex size-13 items-center justify-center rounded-full border-4 border-white ${index <= current ? "bg-orange-500 text-navy-950" : "bg-line"} ${index === current ? "animate-pop" : ""}`}
          >
            <Icon aria-hidden className="size-5" />
          </span>
          <span>
            {label}
            {index <= current && (
              <span className="block text-xs font-normal text-muted sm:text-sm">{timeOf(step)}</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OrderDetails({ order }: { order: Order }) {
  const date = new Date(order.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
  return (
    <section aria-label={`Order ${order.orderNumber}`} className="rounded-2xl border border-line p-5 sm:p-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-semibold">Order {order.orderNumber}</h2>
        <p className="text-muted">
          {date}, to {order.city}
        </p>
      </div>
      <OrderProgress order={order} />
      {(order.courier || order.trackingNumber) && order.status !== "cancelled" && (
        <div className="animate-rise mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-surface p-4">
          <p>
            Sent with <strong>{order.courier ?? "courier"}</strong>
            {order.trackingNumber && (
              <span className="block text-muted">
                Tracking number: <strong className="text-ink select-all">{order.trackingNumber}</strong>
              </span>
            )}
          </p>
          {order.trackingUrl && (
            <a
              href={order.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-dark sm:ml-auto"
            >
              Track parcel
              <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
        </div>
      )}
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {order.items.map((item, index) => (
          <li key={index} className="flex items-center gap-4 py-3">
            <span className="relative size-16 shrink-0 rounded-lg bg-surface">
              {item.image && (
                <Image src={item.image} alt="" fill sizes="64px" className="object-contain p-1.5" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              {item.slug ? (
                <Link href={`/product/${item.slug}`} className="hover:text-navy-700 hover:underline">
                  {item.name}
                </Link>
              ) : (
                item.name
              )}
              <span className="block text-sm text-muted">
                {[formatOptions(item.options), `Quantity: ${item.quantity}`].filter(Boolean).join(", ")}
              </span>
            </span>
            <span className="font-semibold whitespace-nowrap">
              {formatPrice(item.unitPrice * item.quantity)}
            </span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 ml-auto max-w-xs space-y-1.5">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd>{formatPrice(order.subtotal)}</dd>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between text-success">
            <dt>Discount ({order.couponCode})</dt>
            <dd>-{formatPrice(order.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd>{order.shippingFee === 0 ? "Free" : formatPrice(order.shippingFee)}</dd>
        </div>
        <div className="flex justify-between text-lg font-bold">
          <dt>Total</dt>
          <dd>{formatPrice(order.total)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{paymentLabels[order.paymentMethod]}</dt>
          <dd className={`font-semibold ${order.paymentStatus === "paid" ? "text-success" : ""}`}>
            {order.paymentStatus === "paid" ? "Paid" : order.paymentMethod === "cod" ? "Pay the rider" : "Not paid yet"}
          </dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <OrderAgain items={order.items} />
      </div>
    </section>
  );
}
