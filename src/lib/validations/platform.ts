import { z } from "zod";
import { Constants } from "@/types/database";

/** Turns "Green Valley Grocery!" into "green-valley-grocery". */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));

export const createShopSchema = z.object({
  // Shop
  name: z.string().trim().min(2, "Shop name is too short").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single dashes only"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .transform((v) => (v === "" ? null : v))
    .pipe(z.email("Enter a valid email address").nullable()),
  phone: optionalText(40),
  address: optionalText(300),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, e.g. USD"),
  taxRate: z.coerce.number().min(0, "Tax cannot be negative").max(100, "Tax cannot exceed 100%"),
  receiptPrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,10}$/, "1–10 letters or numbers, e.g. GV"),

  // Subscription
  planId: z.uuid("Choose a plan"),
  trialDays: z.coerce.number().int().min(0).max(365),

  // First Shop Admin account
  ownerName: z.string().trim().min(2, "Enter the owner's name").max(100),
  ownerEmail: email,
  ownerPassword: z
    .string()
    .min(8, "At least 8 characters")
    .max(72, "At most 72 characters")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export type CreateShopInput = z.infer<typeof createShopSchema>;

export const shopStatusSchema = z.object({
  shopId: z.uuid(),
  reason: z.string().trim().max(500).optional().default(""),
});

export const deleteShopSchema = z.object({
  shopId: z.uuid(),
  confirmSlug: z.string().trim(),
});

export const updateSubscriptionSchema = z.object({
  shopId: z.uuid(),
  planId: z.uuid("Choose a plan"),
  status: z.enum(Constants.public.Enums.subscription_status),
  // <input type="date"> sends YYYY-MM-DD; the period ends at the end of that day (UTC).
  periodEnd: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
    .transform((d) => `${d}T23:59:59.000Z`),
});

export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
