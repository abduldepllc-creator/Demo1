/**
 * SUPABASE implementation of the platform (Super Admin) services.
 *
 * Reads and writes use the signed-in Super Admin's own session, so RLS still
 * applies. The secret-key admin client is used ONLY for what a user session
 * cannot do: creating and deleting Auth accounts.
 */
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  CreateShopInput,
  ResetOwnerPasswordInput,
  UpdateSubscriptionInput,
} from "@/lib/validations/platform";
import type { Json } from "@/types/database";
import type { Plan, Shop, ShopStatus } from "@/types/models";
import {
  PlatformError,
  type ActivityFilter,
  type ActivityPage,
  type NewActivity,
  type ShopDetail,
  type ShopStats,
  type StaffMember,
} from "./types";
import { CURRENCY } from "@/lib/utils/format";

/** Unexpected database errors are bugs: fail loudly, never silently. */
function fail(context: string, error: { message: string; code?: string }): never {
  throw new Error(`${context}: ${error.message}${error.code ? ` (${error.code})` : ""}`);
}

export async function listShopStats(): Promise<ShopStats[]> {
  const supabase = await createClient();
  const [stats, shops] = await Promise.all([
    supabase.rpc("get_platform_stats"),
    supabase.from("shops").select("id, slug, created_at"),
  ]);
  if (stats.error) fail("Loading platform stats", stats.error);
  if (shops.error) fail("Loading shops", shops.error);

  const byId = new Map(shops.data.map((s) => [s.id, s]));
  return stats.data.map((row) => {
    const shop = byId.get(row.shop_id);
    return {
      shopId: row.shop_id,
      name: row.shop_name,
      slug: shop?.slug ?? "",
      status: row.shop_status,
      createdAt: shop?.created_at ?? "",
      planName: row.plan_name,
      subscriptionStatus: row.subscription_status,
      periodEnd: row.current_period_end,
      staffCount: Number(row.staff_count),
      productCount: Number(row.product_count),
      salesCount30d: Number(row.sales_count_30d),
      revenue30d: Number(row.revenue_30d),
      lastSaleAt: row.last_sale_at,
    };
  });
}

export async function getShopDetail(shopId: string): Promise<ShopDetail | null> {
  const supabase = await createClient();
  const [shop, subscription, staff, stats] = await Promise.all([
    supabase.from("shops").select("*").eq("id", shopId).maybeSingle(),
    supabase.from("subscriptions").select("*, plan:plans(*)").eq("shop_id", shopId).maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, email, role, is_active")
      .eq("shop_id", shopId)
      .order("role")
      .order("full_name"),
    listShopStats(),
  ]);
  if (shop.error) fail("Loading shop", shop.error);
  if (subscription.error) fail("Loading subscription", subscription.error);
  if (staff.error) fail("Loading staff", staff.error);
  if (!shop.data) return null;

  const shopStats = stats.find((s) => s.shopId === shopId);
  if (!shopStats) return null;

  const { plan, ...sub } = subscription.data ?? { plan: null };
  return {
    shop: shop.data,
    subscription: subscription.data ? (sub as ShopDetail["subscription"]) : null,
    plan: plan ?? null,
    staff: staff.data.map((p) => ({
      id: p.id,
      fullName: p.full_name,
      email: p.email,
      role: p.role,
      isActive: p.is_active,
    })),
    stats: shopStats,
  };
}

export async function listPlans(): Promise<Plan[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("plans").select("*").order("price_monthly");
  if (error) fail("Loading plans", error);
  return data;
}

export async function listActivity({
  shopId,
  page = 1,
  pageSize = 25,
}: ActivityFilter): Promise<ActivityPage> {
  const supabase = await createClient();
  let query = supabase
    .from("activity_logs")
    .select("*, shop:shops(id, name), actor:profiles(id, full_name, email)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (shopId) query = query.eq("shop_id", shopId);

  const { data, count, error } = await query;
  if (error) fail("Loading activity", error);

  return {
    entries: data.map((a) => ({
      id: a.id,
      createdAt: a.created_at,
      action: a.action,
      entityType: a.entity_type,
      entityId: a.entity_id,
      metadata: a.metadata,
      shop: a.shop,
      actor: a.actor ? { id: a.actor.id, fullName: a.actor.full_name, email: a.actor.email } : null,
    })),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function logActivity(entry: NewActivity): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("activity_logs").insert({
    actor_id: entry.actorId,
    shop_id: entry.shopId,
    action: entry.action,
    entity_type: entry.entityType ?? null,
    entity_id: entry.entityId ?? null,
    metadata: (entry.metadata ?? {}) as Json,
  });
  if (error) fail("Writing activity log", error);
}

export async function createShop(
  input: CreateShopInput,
): Promise<{ shopId: string; ownerId: string }> {
  const supabase = await createClient();

  const now = new Date();
  const trial = input.trialDays > 0;
  const periodEnd = new Date(now);
  if (trial) periodEnd.setUTCDate(periodEnd.getUTCDate() + input.trialDays);
  else periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

  // 1. Shop (RLS: only a Super Admin may insert).
  const { data: shop, error: shopError } = await supabase
    .from("shops")
    .insert({
      name: input.name,
      slug: input.slug,
      email: input.email,
      phone: input.phone,
      address: input.address,
      currency: CURRENCY, // one platform currency
      tax_rate: input.taxRate,
      receipt_prefix: input.receiptPrefix,
    })
    .select("id")
    .single();
  if (shopError) {
    if (shopError.code === "23505") {
      throw new PlatformError("This shop address (slug) is already taken", "slug");
    }
    fail("Creating shop", shopError);
  }

  // If any later step fails, remove the shop again so nothing is half-created.
  const rollback = async () => {
    await supabase.from("shops").delete().eq("id", shop.id);
  };

  // 2. Subscription.
  const { error: subError } = await supabase.from("subscriptions").insert({
    shop_id: shop.id,
    plan_id: input.planId,
    status: trial ? "trialing" : "active",
    current_period_start: now.toISOString(),
    current_period_end: periodEnd.toISOString(),
  });
  if (subError) {
    await rollback();
    fail("Creating subscription", subError);
  }

  // 3. Owner account. Role and shop go in app_metadata, which only the server
  //    can set; the database trigger then creates the matching profile.
  const admin = createAdminClient();
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: input.ownerEmail,
    password: input.ownerPassword,
    email_confirm: true,
    app_metadata: { role: "shop_admin", shop_id: shop.id },
    user_metadata: { full_name: input.ownerName },
  });
  if (userError || !created.user) {
    await rollback();
    if (userError && /already|registered|exists/i.test(userError.message)) {
      throw new PlatformError("An account with this email already exists", "ownerEmail");
    }
    throw new Error(`Creating owner account: ${userError?.message ?? "no user returned"}`);
  }

  return { shopId: shop.id, ownerId: created.user.id };
}

export async function setShopStatus(shopId: string, status: ShopStatus): Promise<Shop> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shops")
    .update({ status })
    .eq("id", shopId)
    .select("*")
    .maybeSingle();
  if (error) fail("Updating shop status", error);
  if (!data) throw new PlatformError("Shop not found");
  return data;
}

export async function deleteShop(shopId: string): Promise<Shop> {
  const supabase = await createClient();

  // Remember the shop's users first: deleting the shop removes their profiles
  // (cascade) but not their Auth accounts.
  const { data: members, error: membersError } = await supabase
    .from("profiles")
    .select("id")
    .eq("shop_id", shopId);
  if (membersError) fail("Loading shop users", membersError);

  const { data: shop, error } = await supabase
    .from("shops")
    .delete()
    .eq("id", shopId)
    .select("*")
    .maybeSingle();
  if (error) fail("Deleting shop", error);
  if (!shop) throw new PlatformError("Shop not found");

  // Remove the now-orphaned Auth accounts. Without a profile they already
  // have no access, so a failure here is logged rather than fatal.
  const admin = createAdminClient();
  for (const { id } of members) {
    const { error: deleteError } = await admin.auth.admin.deleteUser(id);
    if (deleteError) console.error(`Could not delete auth user ${id}: ${deleteError.message}`);
  }

  return shop;
}

export async function updateSubscription(input: UpdateSubscriptionInput): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .update({ plan_id: input.planId, status: input.status, current_period_end: input.periodEnd })
    .eq("shop_id", input.shopId)
    .select("id")
    .maybeSingle();
  if (error) {
    if (error.code === "23514") {
      throw new PlatformError("The period must end after it started", "periodEnd");
    }
    fail("Updating subscription", error);
  }
  if (!data) throw new PlatformError("This shop has no subscription");
}

/**
 * Sets a new password for one of the shop's owners (Shop Admins). The target
 * is looked up with the Super Admin's own session (RLS applies) and must be a
 * Shop Admin of THIS shop; only then is the secret-key client used to change
 * the Auth password.
 */
export async function resetOwnerPassword(input: ResetOwnerPasswordInput): Promise<StaffMember> {
  const supabase = await createClient();
  const { data: owner, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .eq("id", input.ownerId)
    .eq("shop_id", input.shopId)
    .eq("role", "shop_admin")
    .maybeSingle();
  if (error) fail("Loading shop owner", error);
  if (!owner) throw new PlatformError("Shop owner not found");

  const { error: updateError } = await createAdminClient().auth.admin.updateUserById(owner.id, {
    password: input.password,
  });
  if (updateError) throw new Error(`Resetting password: ${updateError.message}`);
  return {
    id: owner.id,
    fullName: owner.full_name,
    email: owner.email,
    role: owner.role,
    isActive: owner.is_active,
  };
}
