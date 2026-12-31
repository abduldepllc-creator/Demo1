import { z } from "zod";
import { paymentMethods } from "@/config/payments";
import { provinces } from "@/config/site";

const phone = z
  .string()
  .trim()
  .refine(
    (value) => /^(0092|92|0)?3\d{9}$/.test(value.replace(/\D/g, "")),
    "Enter a Pakistani mobile number, like 0300 1234567",
  );
const optionalEmail = z.union([z.literal(""), z.email("Enter a valid email or leave it empty").max(200)]);
const name = z.string().trim().min(2, "Enter your name").max(100, "This name is too long");

export const checkoutSchema = z.object({
  name,
  phone,
  email: optionalEmail,
  address: z
    .string()
    .trim()
    .min(5, "Enter your full address with house and street")
    .max(500, "This address is too long"),
  city: z.string().trim().min(2, "Enter your city").max(100),
  province: z.enum(provinces, "Choose your province"),
  notes: z.string().trim().max(1000, "Keep notes under 1000 characters"),
  payment: z.enum(paymentMethods, "Choose how you want to pay"),
});

export const cartItemsSchema = z
  .array(z.object({ variantId: z.uuid(), quantity: z.int().min(1).max(100) }))
  .min(1)
  .max(100);

export const contactSchema = z.object({
  name,
  phone,
  email: optionalEmail,
  message: z.string().trim().min(5, "Write a short message").max(2000, "Keep it under 2000 characters"),
});

export const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(1, "Enter your order number").max(30),
  phone,
});

export const reviewSchema = z.object({
  slug: z.string().min(1).max(200),
  name: z.string().trim().min(2, "Enter your name").max(60, "This name is too long"),
  rating: z.coerce.number("Choose a rating").int().min(1, "Choose a rating").max(5),
  comment: z.string().trim().min(5, "Write a few words").max(1000, "Keep it under 1000 characters"),
  phone: z.union([z.literal(""), phone]),
});

export const stockRequestSchema = z.object({ variantId: z.uuid(), phone });

export const emailSchema = z.email("Enter a valid email").max(200);

export type FieldErrors = Record<string, string>;

/** The first message for each field. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

/** Reads plain text fields from a form. */
export function formValues<K extends string>(form: FormData, keys: readonly K[]) {
  return Object.fromEntries(
    keys.map((key) => {
      const value = form.get(key);
      return [key, typeof value === "string" ? value : ""];
    }),
  ) as Record<K, string>;
}
