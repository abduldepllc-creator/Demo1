"use server";

import { refresh, revalidateTag } from "next/cache";
import { z } from "zod";
import { STOCK_TAG } from "@/lib/data/catalog";
import { cancelOrder, checkCoupon, markWhatsAppOrder, placeOrder, trackOrder } from "@/lib/data/orders";
import {
  cartItemsSchema,
  checkoutSchema,
  formValues,
  toFieldErrors,
  trackOrderSchema,
  type FieldErrors,
} from "@/lib/validation";
import type { CouponCheck, Order } from "@/types";

export type CheckoutResult =
  | { ok: true; token: string; orderNumber: string }
  | { ok: false; message: string; fields?: FieldErrors; cartChanged?: boolean; couponFailed?: boolean };

const cartProblems: Record<string, string> = {
  CART_EMPTY: "Your cart is empty.",
  ITEM_UNAVAILABLE: "Something in your cart is no longer sold. Remove it to continue.",
  OUT_OF_STOCK: "There is not enough stock for something in your cart. Lower the quantity to continue.",
  COUPON_INVALID: "This discount code can no longer be used. Check the new total, then order again.",
  PAYMENT_INVALID: "This way of paying was just switched off. Choose another one.",
  PRICE_CHANGED: "A price changed since you opened this page. Check the new total, then order again.",
};

export async function submitOrder(input: {
  idempotencyKey: string;
  customer: Record<string, string>;
  items: { variantId: string; quantity: number }[];
  expectedTotal: number;
  coupon?: string;
  channel?: "website" | "whatsapp";
}): Promise<CheckoutResult> {
  const customer = checkoutSchema.safeParse(input?.customer);
  if (!customer.success) {
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fields: toFieldErrors(customer.error),
    };
  }
  const order = z
    .object({
      idempotencyKey: z.uuid(),
      items: cartItemsSchema,
      expectedTotal: z.int().min(0),
      coupon: z.string().max(20).optional(),
      channel: z.enum(["website", "whatsapp"]).default("website"),
    })
    .safeParse(input);
  if (!order.success) return { ok: false, message: cartProblems.CART_EMPTY, cartChanged: true };

  try {
    const placed = await placeOrder({ ...order.data, customer: customer.data });
    if (order.data.channel === "whatsapp") {
      // The order is safe already, so a problem here must not look like a failed order.
      await markWhatsAppOrder(placed.accessToken).catch((error) =>
        console.error("Order was not marked as a WhatsApp order:", error),
      );
    }
    revalidateTag(STOCK_TAG, "max");
    return { ok: true, token: placed.accessToken, orderNumber: placed.orderNumber };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code in cartProblems) {
      return {
        ok: false,
        message: cartProblems[code],
        cartChanged: true,
        couponFailed: code === "COUPON_INVALID",
      };
    }
    console.error("Order failed:", error);
    return {
      ok: false,
      message: "Your order was not placed because of a problem on our side. Please try again.",
    };
  }
}

/** Cancels the customer's own order. Returns what went wrong, or nothing. */
export async function cancelMyOrder(token: string): Promise<{ message?: string }> {
  if (!z.uuid().safeParse(token).success) return { message: "This order was not found." };
  try {
    await cancelOrder(token);
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_ALREADY_CONFIRMED") {
      return { message: "We have already confirmed this order. Contact us to change or cancel it." };
    }
    console.error("Cancelling failed:", error);
    return { message: "The order was not cancelled. Please try again." };
  }
  // The pieces are for sale again.
  revalidateTag(STOCK_TAG, "max");
  refresh();
  return {};
}

export type TrackState = {
  values: { orderNumber: string; phone: string };
  fields?: FieldErrors;
  message?: string;
  order?: Order;
};

export async function findOrder(_: TrackState, form: FormData): Promise<TrackState> {
  const values = formValues(form, ["orderNumber", "phone"]);
  const parsed = trackOrderSchema.safeParse(values);
  if (!parsed.success) return { values, fields: toFieldErrors(parsed.error) };
  try {
    const order = await trackOrder(parsed.data.orderNumber, parsed.data.phone);
    if (order) return { values, order };
    return {
      values,
      message: "No order matches this number and phone. Use the phone number you ordered with.",
    };
  } catch (error) {
    console.error("Tracking failed:", error);
    return { values, message: "We could not look up your order right now. Please try again." };
  }
}

export async function applyCoupon(code: string, subtotal: number): Promise<CouponCheck> {
  const parsed = z
    .object({ code: z.string().trim().min(1).max(20), subtotal: z.int().min(0) })
    .safeParse({ code, subtotal });
  if (!parsed.success) return { ok: false, reason: "NOT_FOUND" };
  return checkCoupon(parsed.data.code, parsed.data.subtotal);
}
