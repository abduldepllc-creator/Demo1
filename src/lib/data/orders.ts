import "server-only";
import { callDb } from "@/lib/db";
import type { CartVariant, CouponCheck, Order } from "@/types";

/** Uncached: these must always be current. */

export function getCartVariants(ids: string[]) {
  return callDb<CartVariant[]>("get_cart_variants", { p_ids: ids });
}

export function placeOrder(input: {
  idempotencyKey: string;
  customer: Record<string, string>;
  items: { variantId: string; quantity: number }[];
  expectedTotal: number;
  coupon?: string;
}) {
  return callDb<{ orderNumber: string; accessToken: string }>("place_order", {
    p_idempotency_key: input.idempotencyKey,
    p_customer: input.customer,
    p_items: input.items,
    p_expected_total: input.expectedTotal,
    p_coupon: input.coupon,
  });
}

/** Tells the shop to expect a WhatsApp message about this order. */
export function markWhatsAppOrder(token: string) {
  return callDb<null>("mark_whatsapp_order", { p_token: token });
}

export function getOrder(token: string) {
  return callDb<Order | null>("get_order", { p_token: token });
}

export function trackOrder(orderNumber: string, phone: string) {
  return callDb<Order | null>("track_order", { p_order_number: orderNumber, p_phone: phone });
}

export function cancelOrder(token: string) {
  return callDb<null>("cancel_order", { p_token: token });
}

/** Asks the shop to tell this customer when the product is back. */
export function requestStock(variantId: string, phone: string) {
  return callDb<null>("request_stock", { p_variant_id: variantId, p_phone: phone });
}

export function sendContactMessage(input: { name: string; phone: string; email: string; message: string }) {
  return callDb<null>("send_contact_message", {
    p_name: input.name,
    p_phone: input.phone,
    p_email: input.email,
    p_message: input.message,
  });
}

export function checkCoupon(code: string, subtotal: number) {
  return callDb<CouponCheck>("check_coupon", { p_code: code, p_subtotal: subtotal });
}

export function submitReview(input: {
  slug: string;
  name: string;
  rating: number;
  comment: string;
  phone: string;
}) {
  return callDb<null>("submit_review", {
    p_slug: input.slug,
    p_name: input.name,
    p_rating: input.rating,
    p_comment: input.comment,
    p_phone: input.phone || null,
  });
}

export function subscribe(email: string) {
  return callDb<null>("subscribe", { p_email: email });
}

export function getCatalogVersion() {
  return callDb<number>("get_catalog_version");
}
