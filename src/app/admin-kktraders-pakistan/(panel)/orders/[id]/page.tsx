import type { Metadata } from "next";
import { ArrowLeft, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { OrderActions, OrderEditForm } from "@/components/admin/order-controls";
import { ChannelBadge, PageFrame, Panel, PaymentBadge, StatusBadge, Thumb } from "@/components/admin/ui";
import { ADMIN_PATH, orderStatuses } from "@/config/admin";
import { paymentLabels } from "@/config/payments";
import { site } from "@/config/site";
import { formatDateTime, isUuid, whatsappNumber } from "@/lib/admin-utils";
import { getAdminOrder } from "@/lib/data/admin";
import { formatOptions, formatPrice, whatsappLink } from "@/lib/utils";
import type { OrderEvent } from "@/types";

export const metadata: Metadata = { title: "Order" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const order = await getAdminOrder(id);
  // Deleted a moment ago, maybe in another window.
  if (!order) redirect(`${ADMIN_PATH}/orders`);
  const message = [
    `Assalam o Alaikum ${order.customer_name}, this is ${site.name} about your order ${order.order_number} (${formatPrice(order.total)}).`,
    ...(order.tracking_number && order.status === "shipped"
      ? [`It is on its way with ${order.courier ?? "the courier"}. Tracking number: ${order.tracking_number}`]
      : []),
    ...(order.tracking_url && order.status === "shipped" ? [order.tracking_url] : []),
  ].join("\n");
  const label = (event: OrderEvent["event"]) =>
    event === "paid"
      ? "Paid"
      : event === "unpaid"
        ? "Marked as not paid"
        : event === "cancelled" && order.cancelled_by === "customer"
          ? "Cancelled by the customer"
          : event === "pending"
            ? "Order received"
            : orderStatuses.find((s) => s.value === event)!.label;
  // Typing survives a live update, unless somebody else changed these very fields.
  const formKey = JSON.stringify([
    order.customer_name,
    order.phone,
    order.address,
    order.city,
    order.province,
    order.admin_note,
    order.courier,
    order.tracking_number,
    order.tracking_url,
  ]);
  const sums = [
    { label: "Subtotal", value: formatPrice(order.subtotal) },
    ...(order.discount
      ? [{ label: `Discount (${order.coupon_code})`, value: `- ${formatPrice(order.discount)}` }]
      : []),
    { label: "Delivery", value: order.shipping_fee ? formatPrice(order.shipping_fee) : "Free" },
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 print:block">
        <h2 className="text-2xl font-semibold">{order.order_number}</h2>
        <span className="print:hidden">
          <StatusBadge status={order.status} />
        </span>
        <ChannelBadge channel={order.channel} />
        <PaymentBadge method={order.payment_method} status={order.payment_status} />
        <p className="text-muted">{formatDateTime(order.created_at)}</p>
        <div className="xl:ml-auto print:hidden">
          <OrderActions id={order.id} number={order.order_number} status={order.status} payment={order.payment_status} />
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr] print:block print:space-y-6">
        <div className="space-y-6">
          <Panel title="Items">
            <ul className="divide-y divide-line px-5">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-4">
                  <Thumb src={item.image_url} className="size-16" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.product_name}</p>
                    <p className="text-sm text-muted">{formatOptions(item.options)}</p>
                    <p className="text-sm text-muted">
                      {item.quantity} × {formatPrice(item.unit_price)}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatPrice(item.quantity * item.unit_price)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-line p-5">
              {sums.map((sum) => (
                <div key={sum.label} className="flex justify-between text-muted">
                  <dt>{sum.label}</dt>
                  <dd className="tabular-nums">{sum.value}</dd>
                </div>
              ))}
              <div className="flex justify-between pt-2 text-xl font-bold">
                <dt>
                  {order.payment_status === "paid"
                    ? "Total, already paid"
                    : order.payment_method === "cod"
                      ? "To collect in cash"
                      : `To receive by ${paymentLabels[order.payment_method]}`}
                </dt>
                <dd className="tabular-nums">{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </Panel>
          <Panel title="History" className="print:hidden">
            <ol className="p-5 pt-2">
              {order.history.map((entry, index) => (
                <li
                  key={index}
                  className="relative flex flex-wrap justify-between gap-x-4 border-l-2 border-line pb-4 pl-5 last:border-transparent last:pb-0"
                >
                  <span
                    aria-hidden
                    className={`absolute top-1.5 -left-[0.4rem] size-2.5 rounded-full ${index === order.history.length - 1 ? "bg-orange-500" : "bg-navy-700"}`}
                  />
                  <span className="font-medium">{label(entry.event)}</span>
                  <time dateTime={entry.at} className="text-muted">
                    {formatDateTime(entry.at)}
                  </time>
                </li>
              ))}
            </ol>
          </Panel>
          {order.notes && (
            <Panel title="Note from the customer">
              <p className="p-5 pt-2 whitespace-pre-line">{order.notes}</p>
            </Panel>
          )}
        </div>
        <div className="space-y-6">
          <Panel title="Customer">
            <div className="p-5 pt-2">
              <p className="text-lg font-semibold">{order.customer_name}</p>
              <p>{order.phone}</p>
              {order.email && <p className="break-all">{order.email}</p>}
              <p className="mt-3">
                {order.address}
                <br />
                {order.city}, {order.province}
              </p>
              <p className="mt-3 text-muted print:hidden">
                {order.previous_orders ? (
                  <Link href={`${ADMIN_PATH}/orders?q=${encodeURIComponent(order.phone)}`} className="link">
                    {order.previous_orders} other {order.previous_orders === 1 ? "order" : "orders"}
                  </Link>
                ) : (
                  "First order from this number"
                )}
              </p>
              <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                <a
                  href={whatsappLink(whatsappNumber(order.phone), message)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn bg-success text-white hover:bg-success/85"
                >
                  <MessageCircle aria-hidden className="size-4" />
                  WhatsApp
                </a>
                <a href={`tel:${order.phone}`} className="btn btn-outline">
                  <Phone aria-hidden className="size-4" />
                  Call
                </a>
              </div>
            </div>
          </Panel>
          <Panel title="Delivery details and courier" className="print:hidden">
            <OrderEditForm key={formKey} order={order} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageFrame
      title="Order"
      actions={
        <Link href={`${ADMIN_PATH}/orders`} className="btn btn-outline">
          <ArrowLeft aria-hidden className="size-4" />
          All orders
        </Link>
      }
    >
      <Content params={params} />
    </PageFrame>
  );
}
