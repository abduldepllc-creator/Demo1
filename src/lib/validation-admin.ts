import { z } from "zod";
import { paymentMethods } from "@/config/payments";
import { provinces } from "@/config/site";

/** Rules for everything the admin panel saves. */

const required = (what: string, max = 200) =>
  z.string().trim().min(1, `Enter ${what}`).max(max, "This is too long");
/** An empty field is saved as "nothing". */
const optional = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, "This is too long")
    .nullish()
    .transform((value) => value || null);
const whole = z
  .int("Enter a whole number")
  .min(0, "This cannot be negative")
  .max(100_000_000, "This is too high");
const positive = z
  .int("Enter a whole number")
  .min(1, "Enter a number above 0")
  .max(100_000_000, "This is too high");
const optionalPositive = positive.nullish().transform((value) => value ?? null);
const optionalWhole = whole.nullish().transform((value) => value ?? null);
const date = z.iso
  .datetime({ offset: true, error: "Choose a valid date" })
  .nullish()
  .transform((value) => value ?? null);
const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and single dashes, like cotton-kurta");
const image = z
  .string()
  .refine((value) => /^(\/(images|media)\/|https?:\/\/)/.test(value), "Upload an image")
  .nullish()
  .transform((value) => value || null);
const link = optional(500).refine((value) => value === null || /^(\/(?!\/)|https:\/\/)/.test(value), {
  error: "Start with / for a page of this website, or with https://",
});
const theme = z.enum(["navy", "orange", "light"]);
const endsAfterStart = (value: { starts_at: string | null; ends_at: string | null }) =>
  !value.starts_at || !value.ends_at || new Date(value.ends_at) > new Date(value.starts_at);
const endError = { path: ["ends_at"], error: "The end must be after the start" };

export const recordSchemas = {
  categories: z.object({
    name: required("a name", 80),
    slug,
    parent_id: z
      .uuid()
      .nullish()
      .transform((value) => value ?? null),
    description: optional(300),
    image_url: image,
    sort_order: whole,
    is_active: z.boolean(),
  }),
  coupons: z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{3,20}$/, "Use 3 to 20 letters and numbers, without spaces"),
      type: z.enum(["percent", "fixed"]),
      value: positive,
      min_subtotal: whole,
      max_discount: optionalPositive,
      usage_limit: optionalPositive,
      starts_at: date,
      ends_at: date,
      is_active: z.boolean(),
    })
    .refine((c) => c.type !== "percent" || c.value <= 100, {
      path: ["value"],
      error: "A percentage cannot be above 100",
    })
    .refine(endsAfterStart, endError),
  banners: z.object({
    title: required("a title", 80),
    subtitle: optional(200),
    image_url: image,
    cta_label: optional(40),
    cta_href: link,
    theme,
    sort_order: whole,
    is_active: z.boolean(),
  }),
  popups: z
    .object({
      name: required("a name", 80),
      type: z.enum(["promo", "coupon", "newsletter"]),
      title: required("a title", 100),
      body: optional(500),
      image_url: image,
      coupon_code: optional(20).transform((value) => value?.toUpperCase() ?? null),
      cta_label: optional(40),
      cta_href: link,
      position: z.enum(["center", "corner", "bar"]),
      theme,
      trigger: z.enum(["delay", "scroll", "exit"]),
      trigger_value: whole.max(100, "Choose 100 or less"),
      frequency: z.enum(["always", "session", "day", "once"]),
      pages: z.enum(["all", "home", "products", "cart"]),
      starts_at: date,
      ends_at: date,
      sort_order: whole,
      is_active: z.boolean(),
    })
    .refine((p) => p.type !== "coupon" || p.coupon_code, {
      path: ["coupon_code"],
      error: "Enter the code to show",
    })
    .refine(endsAfterStart, endError),
  reviews: z.object({ is_approved: z.boolean(), reply: optional(1000) }).partial(),
  contact_messages: z.object({ is_read: z.boolean() }),
  stock_requests: z.object({ is_done: z.boolean() }),
};

export type EditableTable = keyof typeof recordSchemas;

export const productSchema = z
  .object({
    category_id: z.uuid("Choose a category"),
    name: required("a name", 150),
    slug,
    short_description: optional(300),
    description: optional(10_000),
    price: positive,
    compare_at_price: optionalPositive,
    cost: optionalWhole,
    specs: z.record(z.string().trim().min(1).max(60), z.string().trim().min(1).max(300)),
    keywords: z.string().trim().max(500, "This is too long"),
    is_featured: z.boolean(),
    is_active: z.boolean(),
    images: z
      .array(z.object({ url: z.string().regex(/^(\/(images|media)\/|https?:\/\/)/), alt: optional(200) }))
      .max(12, "Use at most 12 photos"),
    variants: z
      .array(
        z.object({
          id: z.uuid().nullish(),
          sku: optional(60),
          options: z.record(z.string().trim().min(1), z.string().trim().min(1)),
          price: optionalPositive,
          cost: optionalWhole,
          stock: whole,
          stock_was: whole.nullish(),
        }),
      )
      .min(1, "Add at least one variant")
      .max(200, "Use at most 200 variants"),
  })
  .refine((p) => p.compare_at_price === null || p.compare_at_price > p.price, {
    path: ["compare_at_price"],
    error: "The old price must be higher than the price",
  })
  .refine(
    (p) =>
      new Set(p.variants.map((v) => JSON.stringify(Object.entries(v.options).sort()))).size ===
      p.variants.length,
    {
      path: ["variants"],
      error: "Two variants have the same options",
    },
  );

export const settingsSchema = z
  .object({
  shipping_fee: whole,
  free_shipping_threshold: optionalPositive,
  phone: optional(30),
  whatsapp: optional(20)
    // 0300..., +92 300..., 0092 300... and +92 (0)300... all become 92300...
    .transform((value) => value?.replace(/\D/g, "").replace(/^(0092|920|92|0)?(?=3\d{9}$)/, "92") ?? null)
    .refine((value) => value === null || /^\d{10,15}$/.test(value), "Enter a full number, like 923001234567"),
  email: z.union([z.literal("").transform(() => null), z.null(), z.email("Enter a valid email")]),
  address: optional(300),
  facebook_url: link,
  instagram_url: link,
  tiktok_url: link,
  announcements: z
    .array(z.string().trim().min(1).max(120, "Keep each message under 120 characters"))
    .max(10, "Use at most 10 messages"),
  low_stock_threshold: whole,
  cod_enabled: z.boolean(),
  bank_details: optional(500),
  easypaisa_details: optional(500),
  jazzcash_details: optional(500),
  delivery_days_min: whole.max(60, "Use 60 days or less"),
  delivery_days_max: whole.max(60, "Use 60 days or less"),
  sale_ends_at: date,
})
  .refine((s) => s.delivery_days_max >= s.delivery_days_min, {
    path: ["delivery_days_max"],
    error: "This must be the higher number",
  })
  .refine((s) => s.cod_enabled || s.bank_details || s.easypaisa_details || s.jazzcash_details, {
    path: ["cod_enabled"],
    error: "Customers need at least one way to pay. Switch on cash on delivery or fill in an account.",
  });

const mobile = z
    .string()
    .refine(
      (value) => /^(0092|92|0)?3\d{9}$/.test(value.replace(/\D/g, "")),
      "Enter a number like 0300 1234567",
    );
export const orderEditSchema = z.object({
  customer_name: z.string().trim().min(2, "Enter a name").max(100),
  phone: mobile,
  address: z.string().trim().min(5, "Enter the full address").max(500),
  city: z.string().trim().min(2, "Enter a city").max(100),
  province: z.enum(provinces, "Choose a province"),
  admin_note: z.string().trim().max(2000, "This is too long"),
  courier: optional(60),
  delivery_cost: optionalWhole,
  tracking_number: optional(60),
  tracking_url: optional(500).refine((value) => value === null || value.startsWith("https://"), {
    error: "Start with https://",
  }),
});

export const costSchema = z.object({ id: z.uuid(), cost: whole });

/** An order that the shop enters for a customer. */
export const newOrderSchema = z.object({
  key: z.uuid(),
  name: z.string().trim().min(2, "Enter a name").max(100),
  phone: mobile,
  address: z.string().trim().min(5, "Enter the full address").max(500),
  city: z.string().trim().min(2, "Enter a city").max(100),
  province: z.enum(provinces, "Choose a province"),
  notes: z.string().trim().max(1000, "This is too long"),
  payment: z.enum(paymentMethods),
  channel: z.enum(["phone", "whatsapp"]),
  coupon: z.string().trim().max(20, "This is too long"),
  items: z
    .array(z.object({ variantId: z.uuid(), quantity: z.int().min(1).max(100) }))
    .min(1, "Add at least one product")
    .max(100),
});
