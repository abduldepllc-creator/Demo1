import "server-only";
import { callDb } from "@/lib/db";
import type { CartVariant, Order } from "@/types";

/** Uncached: these must always be current. */

export function getCartVariants(ids: string[]) {
  return callDb<CartVariant[]>("get_cart_variants", { p_ids: ids });
}

export function placeOrder(input: {
  idempotencyKey: string;
  customer: Record<string, string>;
  items: { variantId: string; quantity: number }[];
  expectedTotal: number;
}) {
  return callDb<{ orderNumber: string; accessToken: string }>("place_order", {
    p_idempotency_key: input.idempotencyKey,
    p_customer: input.customer,
    p_items: input.items,
    p_expected_total: input.expectedTotal,
  });
}

export function getOrder(token: string) {
  return callDb<Order | null>("get_order", { p_token: token });
}

export function trackOrder(orderNumber: string, phone: string) {
  return callDb<Order | null>("track_order", { p_order_number: orderNumber, p_phone: phone });
}

export function sendContactMessage(input: {
  name: string;
  phone: string;
  email: string;
  message: string;
}) {
  return callDb<null>("send_contact_message", {
    p_name: input.name,
    p_phone: input.phone,
    p_email: input.email,
    p_message: input.message,
  });
}
