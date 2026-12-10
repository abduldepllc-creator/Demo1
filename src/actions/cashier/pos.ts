"use server";

import { revalidatePath } from "next/cache";
import { requireShopRole } from "@/lib/auth/dal";
import { UserError } from "@/lib/errors";
import { fieldErrors, toFormError, type FormState } from "@/lib/forms";
import { roundMoney } from "@/lib/pos/pricing";
import { formatMoney } from "@/lib/utils/format";
import { closeShiftSchema, openShiftSchema, saleRequestSchema } from "@/lib/validations/pos";
import { logActivity } from "@/services/platform";
import { closeShift, createSale, openShift } from "@/services/pos";

/** Cashiers and Shop Admins may use the till. The shop always comes from the session. */
const requireTillUser = () => requireShopRole(["cashier", "shop_admin"]);

function refreshAfterSale() {
  // Stock, receipts, dashboards and reports all change after a sale.
  revalidatePath("/pos", "layout");
  revalidatePath("/shop", "layout");
}

export type CompleteSaleResult =
  | { ok: true; saleId: string; receiptNumber: string; total: number; changeDue: number }
  | { ok: false; error: string };

/** Called by the checkout screen with the cart. Prices come from the database, never from here. */
export async function completeSaleAction(input: unknown): Promise<CompleteSaleResult> {
  const user = await requireTillUser();
  const parsed = saleRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid sale" };
  }

  try {
    const sale = await createSale(user, parsed.data);
    refreshAfterSale();
    return {
      ok: true,
      saleId: sale.id,
      receiptNumber: sale.receipt_number,
      total: Number(sale.total),
      changeDue: Number(sale.change_due),
    };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    throw error;
  }
}

export async function openShiftAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireTillUser();
  const parsed = openShiftSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const shift = await openShift(user, parsed.data.openingCash);
    await logActivity({
      actorId: user.id,
      shopId: user.shop.id,
      action: "shift.opened",
      entityType: "shift",
      entityId: shift.id,
      metadata: { opening_cash: Number(shift.opening_cash) },
    });
  } catch (error) {
    return toFormError(error);
  }
  refreshAfterSale();
  return { ok: true, message: "Shift opened. You can start selling." };
}

export async function closeShiftAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireTillUser();
  const parsed = closeShiftSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const shift = await closeShift(user, parsed.data.countedCash, parsed.data.notes);
    const expected = Number(shift.expected_cash ?? 0);
    const counted = Number(shift.closing_cash ?? 0);
    const difference = roundMoney(counted - expected);
    await logActivity({
      actorId: user.id,
      shopId: user.shop.id,
      action: "shift.closed",
      entityType: "shift",
      entityId: shift.id,
      metadata: { expected_cash: expected, counted_cash: counted, difference },
    });
    refreshAfterSale();
    const verdict =
      difference === 0
        ? "The drawer balances exactly."
        : difference > 0
          ? `The drawer is ${formatMoney(difference)} over.`
          : `The drawer is ${formatMoney(Math.abs(difference))} short.`;
    return {
      ok: true,
      message: `Shift closed. Expected ${formatMoney(expected)}, counted ${formatMoney(counted)}. ${verdict}`,
    };
  } catch (error) {
    return toFormError(error);
  }
}
