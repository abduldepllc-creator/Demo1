"use server";

import { redirect } from "next/navigation";
import { echoValues, fieldErrors, toFormError, type FormState } from "@/lib/forms";
import {
  createCashierSchema,
  customerSchema,
  movementSchema,
  resetPasswordSchema,
  shopSettingsSchema,
  updateCashierSchema,
  voidSaleSchema,
} from "@/lib/validations/shop";
import {
  createCashier,
  createCustomer,
  deleteCashier,
  deleteCustomer,
  getCashier,
  recordMovement,
  resetCashierPassword,
  updateCashier,
  updateCustomer,
  updateShopSettings,
  voidSale,
} from "@/services/shop";
import { idField, logShopActivity, refreshShopPages, requireShopAdmin } from "./shared";

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
const MOVEMENT_LABEL = {
  purchase: "Stock received",
  damage: "Damage recorded",
  adjustment: "Stock count saved",
};

export async function recordMovementAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData);
  const parsed = movementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    const stock = await recordMovement(user.shop.id, user.id, parsed.data);
    refreshShopPages();
    return { ok: true, message: `${MOVEMENT_LABEL[parsed.data.type]}. New stock: ${stock}.` };
  } catch (error) {
    return toFormError(error, values);
  }
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------
export async function createCashierAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData, ["password"]);
  const parsed = createCashierSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    const id = await createCashier(user.shop.id, parsed.data);
    await logShopActivity(
      user,
      "staff.created",
      { type: "profile", id },
      {
        role: "cashier",
        name: parsed.data.fullName,
        email: parsed.data.email,
      },
    );
  } catch (error) {
    return toFormError(error, values);
  }
  refreshShopPages();
  return { ok: true, message: `Cashier ${parsed.data.fullName} added. They can sign in now.` };
}

export async function updateCashierAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData);
  const parsed = updateCashierSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    const before = await getCashier(user.shop.id, parsed.data.cashierId);
    await updateCashier(user.shop.id, parsed.data);
    if (before && before.isActive !== parsed.data.isActive) {
      await logShopActivity(
        user,
        parsed.data.isActive ? "staff.reactivated" : "staff.deactivated",
        { type: "profile", id: parsed.data.cashierId },
        { name: parsed.data.fullName },
      );
    }
    if (before && before.maxDiscountPercent !== parsed.data.maxDiscountPercent) {
      await logShopActivity(
        user,
        "staff.discount_limit_changed",
        { type: "profile", id: parsed.data.cashierId },
        {
          name: parsed.data.fullName,
          from: before.maxDiscountPercent,
          to: parsed.data.maxDiscountPercent,
        },
      );
    }
  } catch (error) {
    return toFormError(error, values);
  }
  refreshShopPages();
  return { ok: true, message: "Cashier saved." };
}

export async function resetCashierPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    await resetCashierPassword(user.shop.id, parsed.data.cashierId, parsed.data.password);
    await logShopActivity(user, "staff.password_reset", {
      type: "profile",
      id: parsed.data.cashierId,
    });
  } catch (error) {
    return toFormError(error);
  }
  return { ok: true, message: "Password changed. Give the new password to the cashier." };
}

export async function deleteCashierAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const id = idField("cashierId").safeParse(Object.fromEntries(formData));
  if (!id.success) return { error: "Invalid request" };
  const cashierId = id.data.cashierId as string;

  try {
    const name = await deleteCashier(user.shop.id, cashierId);
    await logShopActivity(user, "staff.deleted", { type: "profile", id: cashierId }, { name });
  } catch (error) {
    return toFormError(error);
  }
  refreshShopPages();
  redirect("/shop/staff?deleted=1");
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
export async function createCustomerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData);
  const parsed = customerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  try {
    await createCustomer(user.shop.id, parsed.data);
  } catch (error) {
    return toFormError(error, values);
  }
  refreshShopPages();
  return { ok: true, message: `Customer ${parsed.data.name} added.` };
}

export async function updateCustomerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData);
  const id = idField("customerId").safeParse(Object.fromEntries(formData));
  const parsed = customerSchema.safeParse(Object.fromEntries(formData));
  if (!id.success) return { error: "Invalid request" };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  try {
    await updateCustomer(user.shop.id, id.data.customerId as string, parsed.data);
  } catch (error) {
    return toFormError(error, values);
  }
  refreshShopPages();
  return { ok: true, message: "Customer saved." };
}

export async function deleteCustomerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const id = idField("customerId").safeParse(Object.fromEntries(formData));
  if (!id.success) return { error: "Invalid request" };
  try {
    await deleteCustomer(user.shop.id, id.data.customerId as string);
  } catch (error) {
    return toFormError(error);
  }
  refreshShopPages();
  redirect("/shop/customers?deleted=1");
}

// ---------------------------------------------------------------------------
// Sales
// ---------------------------------------------------------------------------
export async function voidSaleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireShopAdmin();
  const parsed = voidSaleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const receipt = await voidSale(user.shop.id, user.id, parsed.data.saleId, parsed.data.reason);
    await logShopActivity(
      user,
      "sale.voided",
      { type: "sale", id: parsed.data.saleId },
      {
        receipt,
        reason: parsed.data.reason,
      },
    );
  } catch (error) {
    return toFormError(error);
  }
  refreshShopPages();
  return { ok: true, message: "Sale voided. Its stock was returned." };
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export async function updateSettingsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData);
  const parsed = shopSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  try {
    await updateShopSettings(user.shop.id, parsed.data);
    await logShopActivity(user, "shop.settings_updated", { type: "shop", id: user.shop.id });
  } catch (error) {
    return toFormError(error, values);
  }
  refreshShopPages();
  return { ok: true, message: "Settings saved." };
}
