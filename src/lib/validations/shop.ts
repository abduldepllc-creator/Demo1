import { z } from "zod";
import { checkbox } from "@/lib/forms";

/** "" → null for optional text inputs. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

/** "" → null for optional numeric inputs; otherwise a number. */
const optionalNumber = (schema: z.ZodNumber) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(schema.nullable());

const money = z.coerce
  .number({ message: "Enter an amount" })
  .min(0, "Cannot be negative")
  .max(99_999_999, "Too large")
  .transform((v) => Math.round(v * 100) / 100);

const quantity = z.coerce
  .number({ message: "Enter a quantity" })
  .max(9_999_999, "Too large")
  .transform((v) => Math.round(v * 1000) / 1000);

const id = z.uuid("Invalid id");

// ---------------------------------------------------------------------------
// Products & categories
// ---------------------------------------------------------------------------
export const productSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(120),
  sku: optionalText(60),
  barcode: optionalText(60),
  categoryId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(id.nullable()),
  unit: z.string().trim().min(1).max(12).default("pcs"),
  sellPrice: money,
  costPrice: money,
  taxRate: optionalNumber(z.number().min(0, "0–100").max(100, "0–100")),
  lowStockThreshold: quantity.pipe(z.number().min(0, "Cannot be negative")),
  trackStock: checkbox,
  isActive: checkbox,
  /** Only on create: added as a "purchase" movement. */
  openingStock: optionalNumber(z.number().min(0, "Cannot be negative")),
});
export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60),
});

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
export const movementSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("purchase"),
    productId: id,
    quantity: quantity.pipe(z.number().gt(0, "Must be more than 0")),
    note: optionalText(200),
  }),
  z.object({
    type: z.literal("damage"),
    productId: id,
    quantity: quantity.pipe(z.number().gt(0, "Must be more than 0")),
    note: optionalText(200),
  }),
  z.object({
    // The admin enters what they COUNTED; the change is calculated from it.
    type: z.literal("adjustment"),
    productId: id,
    quantity: quantity.pipe(z.number().min(0, "Cannot be negative")),
    note: optionalText(200),
  }),
]);
export type MovementInput = z.infer<typeof movementSchema>;

// ---------------------------------------------------------------------------
// Staff (cashiers)
// ---------------------------------------------------------------------------
const password = z
  .string()
  .min(8, "At least 8 characters")
  .max(72, "At most 72 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

const discountLimit = z.coerce
  .number({ message: "Enter a percentage" })
  .min(0, "0–100")
  .max(100, "0–100");

export const createCashierSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the cashier's name").max(100),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address")),
  password,
  maxDiscountPercent: discountLimit,
});
export type CreateCashierInput = z.infer<typeof createCashierSchema>;

export const updateCashierSchema = z.object({
  cashierId: id,
  fullName: z.string().trim().min(2, "Enter the cashier's name").max(100),
  maxDiscountPercent: discountLimit,
  isActive: checkbox,
});
export type UpdateCashierInput = z.infer<typeof updateCashierSchema>;

export const resetPasswordSchema = z.object({ cashierId: id, password });

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
export const customerSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100),
  phone: optionalText(40),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.email("Enter a valid email address").nullable()),
  notes: optionalText(500),
});
export type CustomerInput = z.infer<typeof customerSchema>;

// ---------------------------------------------------------------------------
// Sales & settings
// ---------------------------------------------------------------------------
export const voidSaleSchema = z.object({
  saleId: id,
  reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(300),
});

export const shopSettingsSchema = z.object({
  name: z.string().trim().min(2, "Shop name is too short").max(100),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.email("Enter a valid email address").nullable()),
  phone: optionalText(40),
  address: optionalText(300),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, e.g. USD"),
  taxRate: z.coerce.number().min(0, "0–100").max(100, "0–100"),
  receiptFooter: optionalText(300),
  allowNegativeStock: checkbox,
});
export type ShopSettingsInput = z.infer<typeof shopSettingsSchema>;

/** YYYY-MM-DD, as sent by <input type="date">. */
export const dateParam = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
