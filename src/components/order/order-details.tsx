import Image from "next/image";
import { formatOptions, formatPrice } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";

const steps: { status: OrderStatus; label: string }[] = [
  { status: "pending", label: "Received" },
  { status: "confirmed", label: "Confirmed" },
  { status: "shipped", label: "On its way" },
  { status: "delivered", label: "Delivered" },
];

function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return <p className="rounded-lg bg-danger/10 p-4 font-semibold text-danger">This order was cancelled.</p>;
  }
  const current = steps.findIndex((step) => step.status === status);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {steps.map((step, index) => (
        <li
          key={step.status}
          aria-current={index === current ? "step" : undefined}
          className={`border-t-4 pt-2 text-sm sm:text-base ${index <= current ? "border-orange-500 font-semibold" : "border-line text-muted"}`}
        >
          {step.label}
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
      <OrderProgress status={order.status} />
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {order.items.map((item, index) => (
          <li key={index} className="flex items-center gap-4 py-3">
            <span className="relative size-16 shrink-0 rounded-lg bg-surface">
              {item.image && <Image src={item.image} alt="" fill sizes="64px" className="object-contain p-1.5" />}
            </span>
            <span className="min-w-0 flex-1">
              {item.name}
              <span className="block text-sm text-muted">
                {[formatOptions(item.options), `Quantity: ${item.quantity}`].filter(Boolean).join(", ")}
              </span>
            </span>
            <span className="font-semibold whitespace-nowrap">{formatPrice(item.unitPrice * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 ml-auto max-w-xs space-y-1.5">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd>{formatPrice(order.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd>{order.shippingFee === 0 ? "Free" : formatPrice(order.shippingFee)}</dd>
        </div>
        <div className="flex justify-between text-lg font-bold">
          <dt>Total, cash on delivery</dt>
          <dd>{formatPrice(order.total)}</dd>
        </div>
      </dl>
    </section>
  );
}
