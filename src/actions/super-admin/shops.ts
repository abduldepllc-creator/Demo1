"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import {
  createShopSchema,
  deleteShopSchema,
  resetOwnerPasswordSchema,
  shopStatusSchema,
  updateSubscriptionSchema,
} from "@/lib/validations/platform";
import {
  createShop,
  deleteShop,
  getShopDetail,
  listPlans,
  logActivity,
  resetOwnerPassword,
  setShopStatus,
  updateSubscription,
} from "@/services/platform";
import { echoValues, fieldErrors, toFormError, type FormState } from "@/lib/forms";

// Every action re-checks the caller. Never rely on the page having checked.
const requireSuperAdmin = () => requireRole(["super_admin"]);

/** Re-render every admin page so lists and stats show the change. */
function refreshAdminPages() {
  revalidatePath("/admin", "layout");
}

export async function createShopAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const values = echoValues(formData, ["ownerPassword"]);

  const parsed = createShopSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  let shopId: string;
  try {
    const created = await createShop(parsed.data);
    shopId = created.shopId;
    await logActivity({
      actorId: admin.id,
      shopId,
      action: "shop.created",
      entityType: "shop",
      entityId: shopId,
      metadata: { name: parsed.data.name, owner: parsed.data.ownerEmail },
    });
  } catch (error) {
    return toFormError(error, values);
  }

  refreshAdminPages();
  redirect(`/admin/shops/${shopId}?created=1`);
}

export async function suspendShopAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const parsed = shopStatusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request" };
  if (!parsed.data.reason)
    return { fieldErrors: { reason: "Give a reason (shown in the activity log)" } };

  try {
    const shop = await setShopStatus(parsed.data.shopId, "suspended");
    await logActivity({
      actorId: admin.id,
      shopId: shop.id,
      action: "shop.suspended",
      entityType: "shop",
      entityId: shop.id,
      metadata: { name: shop.name, reason: parsed.data.reason },
    });
  } catch (error) {
    return toFormError(error);
  }

  refreshAdminPages();
  return { ok: true, message: "Shop suspended. Its users can no longer sign in." };
}

export async function reactivateShopAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const parsed = shopStatusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request" };

  try {
    const shop = await setShopStatus(parsed.data.shopId, "active");
    await logActivity({
      actorId: admin.id,
      shopId: shop.id,
      action: "shop.reactivated",
      entityType: "shop",
      entityId: shop.id,
      metadata: { name: shop.name, ...(parsed.data.reason ? { note: parsed.data.reason } : {}) },
    });
  } catch (error) {
    return toFormError(error);
  }

  refreshAdminPages();
  return { ok: true, message: "Shop reactivated. Its users can sign in again." };
}

export async function deleteShopAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const parsed = deleteShopSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request" };

  // Server-side confirmation: the typed slug must match the real one.
  const detail = await getShopDetail(parsed.data.shopId);
  if (!detail) return { error: "Shop not found" };
  if (parsed.data.confirmSlug !== detail.shop.slug) {
    return { fieldErrors: { confirmSlug: `Type ${detail.shop.slug} exactly to confirm` } };
  }

  try {
    const shop = await deleteShop(parsed.data.shopId);
    // The shop's own log entries were deleted with it, so log at platform level.
    await logActivity({
      actorId: admin.id,
      shopId: null,
      action: "shop.deleted",
      entityType: "shop",
      entityId: shop.id,
      metadata: { name: shop.name, slug: shop.slug, staff: detail.staff.length },
    });
  } catch (error) {
    return toFormError(error);
  }

  refreshAdminPages();
  redirect("/admin/shops?deleted=1");
}

export async function updateSubscriptionAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const values = echoValues(formData);
  const parsed = updateSubscriptionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    await updateSubscription(parsed.data);
    const plan = (await listPlans()).find((p) => p.id === parsed.data.planId);
    await logActivity({
      actorId: admin.id,
      shopId: parsed.data.shopId,
      action: "subscription.updated",
      entityType: "subscription",
      entityId: parsed.data.shopId,
      metadata: {
        plan: plan?.name ?? parsed.data.planId,
        status: parsed.data.status,
        period_end: parsed.data.periodEnd,
      },
    });
  } catch (error) {
    return toFormError(error, values);
  }

  refreshAdminPages();
  return { ok: true, message: "Subscription updated." };
}

/**
 * Super Admin sets a new password for a shop owner (Shop Admin) who forgot
 * theirs. The new password is never echoed back or written to the log.
 */
export async function resetOwnerPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const parsed = resetOwnerPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    // shopId / ownerId come from hidden fields: a problem there is not the user's typo.
    if (errors.shopId || errors.ownerId) return { error: "Invalid request" };
    return { fieldErrors: { password: errors.password } };
  }

  try {
    const owner = await resetOwnerPassword(parsed.data);
    await logActivity({
      actorId: admin.id,
      shopId: parsed.data.shopId,
      action: "owner.password_reset",
      entityType: "profile",
      entityId: owner.id,
      metadata: { name: owner.fullName || owner.email, email: owner.email },
    });
    refreshAdminPages();
    return {
      ok: true,
      message: `Password changed for ${owner.fullName || owner.email}. Give it to them securely; they can sign in with it right away.`,
    };
  } catch (error) {
    return toFormError(error);
  }
}
