import { paymentLabels } from "@/config/payments";
import { site } from "@/config/site";
import type { Order, ProductOptions, StoreSettings } from "@/types";
import { formatOptions, formatPrice, shippingFor } from "./utils";

/** The texts customers send to the shop. *Stars* make WhatsApp show bold text. */

type Item = { name: string; options: ProductOptions; quantity: number; price: number };

const itemLines = (items: Item[]) =>
  items.map(({ name, options, quantity, price }, index) => {
    const choice = formatOptions(options);
    return `${index + 1}. ${name}${choice ? ` (${choice})` : ""}\n    ${quantity} x ${formatPrice(price)} = ${formatPrice(quantity * price)}`;
  });

const delivery = (fee: number) => `Delivery: ${fee === 0 ? "Free" : formatPrice(fee)}`;

/** For ordering straight from a product or the cart: the customer fills in the address in WhatsApp. */
export function cartMessage(
  items: Item[],
  settings: Pick<StoreSettings, "shippingFee" | "freeShippingThreshold" | "payments">,
  { coupon, link }: { coupon?: string; link?: string } = {},
) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const fee = shippingFor(subtotal, settings);
  return [
    `Assalam o Alaikum ${site.name}, I want to order:`,
    "",
    ...itemLines(items),
    "",
    `Subtotal: ${formatPrice(subtotal)}`,
    delivery(fee),
    `*Total: ${formatPrice(subtotal + fee)}*${settings.payments.cod === undefined ? "" : " (cash on delivery)"}`,
    ...(coupon ? [`Discount code: ${coupon} (please take it off the total)`] : []),
    ...(link ? ["", link] : []),
    "",
    "My name:",
    "My address and city:",
  ].join("\n");
}

/** For an order that is already saved: the shop finds the address in the admin panel. */
export function orderMessage(order: Order) {
  return [
    `Assalam o Alaikum ${site.name}, I placed order *${order.orderNumber}*. Please confirm it.`,
    "",
    ...itemLines(order.items.map((item) => ({ ...item, price: item.unitPrice }))),
    "",
    `Subtotal: ${formatPrice(order.subtotal)}`,
    ...(order.discount > 0 ? [`Discount (${order.couponCode}): -${formatPrice(order.discount)}`] : []),
    delivery(order.shippingFee),
    `*Total: ${formatPrice(order.total)}* (${paymentLabels[order.paymentMethod].toLowerCase()})`,
    "",
    `Name: ${order.customerName}`,
    `City: ${order.city}`,
  ].join("\n");
}

/** Sent together with a screenshot of the transfer. */
export function paymentMessage(order: Order) {
  return `Assalam o Alaikum ${site.name}, I paid ${formatPrice(order.total)} for order *${order.orderNumber}* by ${paymentLabels[order.paymentMethod]}. Here is the screenshot:`;
}
