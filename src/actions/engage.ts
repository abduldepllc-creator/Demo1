"use server";

import { requestStock, submitReview, subscribe } from "@/lib/data/orders";
import {
  emailSchema,
  formValues,
  reviewSchema,
  stockRequestSchema,
  toFieldErrors,
  type FieldErrors,
} from "@/lib/validation";

export type ReviewState = {
  values: { slug: string; name: string; rating: string; comment: string; phone: string };
  fields?: FieldErrors;
  error?: string;
  sent?: boolean;
};

export async function sendReview(_: ReviewState, form: FormData): Promise<ReviewState> {
  const values = formValues(form, ["slug", "name", "rating", "comment", "phone"]);
  if (form.get("website")) return { values, sent: true };
  const parsed = reviewSchema.safeParse(values);
  if (!parsed.success) return { values, fields: toFieldErrors(parsed.error) };
  try {
    await submitReview(parsed.data);
    return { values, sent: true };
  } catch (error) {
    console.error("Review failed:", error);
    return { values, error: "Your review was not sent. Please try again." };
  }
}

export type StockRequestState = { message?: string; done?: boolean };

export async function askForStock(_: StockRequestState, form: FormData): Promise<StockRequestState> {
  if (form.get("website")) return { done: true };
  const parsed = stockRequestSchema.safeParse(formValues(form, ["variantId", "phone"]));
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  try {
    await requestStock(parsed.data.variantId, parsed.data.phone);
    return { done: true };
  } catch (error) {
    console.error("Stock request failed:", error);
    return { message: "That did not work. Please try again." };
  }
}

export type SubscribeState = { message?: string; done?: boolean };

export async function joinNewsletter(_: SubscribeState, form: FormData): Promise<SubscribeState> {
  if (form.get("website")) return { done: true };
  const email = emailSchema.safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { message: email.error.issues[0].message };
  try {
    await subscribe(email.data);
    return { done: true };
  } catch (error) {
    console.error("Subscribe failed:", error);
    return { message: "That did not work. Please try again." };
  }
}
