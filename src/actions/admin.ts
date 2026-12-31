"use server";

import { refresh, updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ADMIN_PATH } from "@/config/admin";
import { checkLogin, endSession, requireAdmin, setupProblem, startSession } from "@/lib/auth";
import { callAdmin, findVariants, type AdminTable } from "@/lib/data/admin";
import { CATALOG_TAG } from "@/lib/data/catalog";
import { callDbWithSecret, DbError } from "@/lib/db";
import { formValues, toFieldErrors, type FieldErrors } from "@/lib/validation";
import {
  costSchema,
  newOrderSchema,
  orderEditSchema,
  productSchema,
  recordSchemas,
  settingsSchema,
  type EditableTable,
} from "@/lib/validation-admin";
import type { PaymentStatus } from "@/types";
import type { FoundVariant } from "@/types/admin";

export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; message: string; fields?: FieldErrors };

const messages: Record<string, string> = {
  CATEGORY_LOOP: "A category cannot be inside itself.",
  OUT_OF_STOCK: "There is not enough stock to reopen this order.",
  ORDER_NOT_CANCELLED: "Cancel the order first. Only cancelled orders can be deleted.",
  NOT_FOUND: "This item no longer exists. Refresh the page.",
  ITEM_UNAVAILABLE: "One of the products is no longer sold. Remove it and try again.",
  COUPON_INVALID: "This discount code cannot be used for this order.",
  PAYMENT_INVALID: "This way of paying is switched off in Settings.",
  PRICE_CHANGED: "A price changed just now. Press the button again.",
};

function explain(error: unknown): string {
  if (!(error instanceof DbError)) return "Something went wrong. Please try again.";
  if (error.message in messages) return messages[error.message];
  if (error.code === "23505") {
    if (error.message.includes("sku")) return "Another variant already uses this SKU.";
    if (error.message.includes("slug"))
      return "Another item already uses this web address. Change it a little.";
    if (error.message.includes("code")) return "This code already exists.";
    return "This already exists.";
  }
  if (error.code === "23503" || error.code === "23001")
    return "This is still in use. Move or delete the products and sub-categories in it first.";
  if (error.message.startsWith("SUPABASE_SECRET_KEY") || error.message.includes("is missing. Run"))
    return error.message;
  return "The database did not accept this. Check the values and try again.";
}

/** Runs a change and shows it at once. `catalog` also updates the live website. */
async function change<T>(catalog: boolean, run: () => Promise<T>): Promise<ActionResult<T>> {
  await requireAdmin();
  try {
    const data = await run();
    if (catalog) updateTag(CATALOG_TAG);
    refresh();
    return { ok: true, data };
  } catch (error) {
    console.error("Admin action failed:", error);
    return { ok: false, message: explain(error) };
  }
}

const invalid = (error: z.ZodError): ActionResult<never> => {
  const fields = toFieldErrors(error);
  return { ok: false, message: Object.values(fields)[0] ?? "Check the fields.", fields };
};

// ------------------------------------------------------------------- login

export async function login(_: { message?: string }, form: FormData): Promise<{ message?: string }> {
  const problem = setupProblem();
  if (problem) return { message: problem };
  const { username, password } = formValues(form, ["username", "password"]);
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  try {
    if (!(await callDbWithSecret<boolean>("admin_login_allowed", { p_ip: ip }))) {
      return { message: "Too many wrong attempts. Try again in 15 minutes." };
    }
    if (!checkLogin(username, password)) {
      await callDbWithSecret("admin_login_failed", { p_ip: ip });
      return { message: "The username or password is wrong." };
    }
  } catch (error) {
    console.error("Login failed:", error);
    return { message: explain(error) };
  }
  await startSession();
  redirect(ADMIN_PATH);
}

export async function logout() {
  await endSession();
  redirect(`${ADMIN_PATH}/login`);
}

// ------------------------------------------------------------ simple tables

const catalogTables: AdminTable[] = ["categories", "banners", "popups", "reviews"];

export async function saveRecord(
  table: EditableTable,
  id: string | null,
  data: unknown,
): Promise<ActionResult<string>> {
  await requireAdmin();
  if (!Object.hasOwn(recordSchemas, table)) return { ok: false, message: "Unknown table." };
  const parsed = recordSchemas[table].safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  return change(catalogTables.includes(table), () =>
    callAdmin<string>("admin_save", { p_table: table, p_id: id, p_data: parsed.data }),
  );
}

export async function deleteRecord(table: AdminTable, id: string) {
  return change(catalogTables.includes(table), () =>
    callAdmin<null>("admin_delete", { p_table: table, p_id: id }),
  );
}

// ---------------------------------------------------------------- products

export async function saveProduct(id: string | null, data: unknown): Promise<ActionResult<string>> {
  await requireAdmin();
  const parsed = productSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  // An existing variant without its earlier stock would be saved wrongly.
  const variants = parsed.data.variants.map((v) => ({
    ...v,
    stock_was: v.id ? (v.stock_was ?? v.stock) : undefined,
  }));
  return change(true, () =>
    callAdmin<string>("admin_save_product", { p_id: id, p_data: { ...parsed.data, variants } }),
  );
}

export async function deleteProduct(id: string) {
  return change(true, () => callAdmin<null>("admin_delete_product", { p_id: id }));
}

export async function flagProduct(id: string, flags: { active?: boolean; featured?: boolean }) {
  return change(true, () =>
    callAdmin<null>("admin_flag_product", { p_id: id, p_active: flags.active, p_featured: flags.featured }),
  );
}

/** What the shop pays for a product. Customers never see it. */
export async function setCost(id: string, cost: number): Promise<ActionResult<null>> {
  await requireAdmin();
  const parsed = costSchema.safeParse({ id, cost });
  if (!parsed.success) return invalid(parsed.error);
  return change(false, () =>
    callAdmin<null>("admin_set_cost", { p_product_id: parsed.data.id, p_cost: parsed.data.cost }),
  );
}

export async function adjustStock(variantId: string, amount: number): Promise<ActionResult<number>> {
  if (!Number.isInteger(amount) || Math.abs(amount) > 1_000_000)
    return { ok: false, message: "Enter a whole number." };
  return change(true, () =>
    callAdmin<number>("admin_adjust_stock", { p_variant_id: variantId, p_change: amount }),
  );
}

// ------------------------------------------------------------------ orders

export async function setOrderStatus(id: string, status: string) {
  // Cancelling changes stock, which the website shows.
  return change(true, () => callAdmin<null>("admin_set_order_status", { p_id: id, p_status: status }));
}

export async function updateOrder(id: string, data: unknown): Promise<ActionResult<null>> {
  await requireAdmin();
  const parsed = orderEditSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  return change(false, () => callAdmin<null>("admin_update_order", { p_id: id, p_data: parsed.data }));
}

export async function setPayment(id: string, status: PaymentStatus) {
  return change(false, () => callAdmin<null>("admin_set_payment", { p_id: id, p_status: status }));
}

/** Products for the "New order" form. */
export async function searchVariants(search: string): Promise<FoundVariant[]> {
  const text = String(search).trim().slice(0, 100);
  return text ? findVariants(text) : [];
}

/** Returns the id of the new order. */
export async function createOrder(data: unknown): Promise<ActionResult<string>> {
  await requireAdmin();
  const parsed = newOrderSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  const { key, items, channel, coupon, ...customer } = parsed.data;
  const result = await change(true, () =>
    callAdmin<string>("admin_create_order", {
      p_key: key,
      p_customer: customer,
      p_items: items,
      p_channel: channel,
      p_coupon: coupon || null,
    }),
  );
  if (!result.ok && result.message === messages.OUT_OF_STOCK)
    return { ok: false, message: "There is not enough stock for one of the products." };
  return result;
}

export async function deleteOrder(id: string) {
  return change(false, () => callAdmin<null>("admin_delete_order", { p_id: id }));
}

export async function saveSettings(data: unknown): Promise<ActionResult<null>> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  return change(true, () => callAdmin<null>("admin_save_settings", { p_data: parsed.data }));
}
