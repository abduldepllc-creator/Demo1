/**
 * MOCK implementation of the platform (Super Admin) services.
 * Mirrors the database behaviour: same stats rules as get_platform_stats(),
 * same cascade on shop deletion, same uniqueness rules.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { getMockStore, hashPassword } from "@/lib/mock/store";
import type {
  CreateShopInput,
  ResetOwnerPasswordInput,
  UpdateSubscriptionInput,
} from "@/lib/validations/platform";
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

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function statsFor(shop: Shop, now: number): ShopStats {
  const db = getMockStore();
  const subscription = db.subscriptions.find((s) => s.shop_id === shop.id) ?? null;
  const plan = subscription ? (db.plans.find((p) => p.id === subscription.plan_id) ?? null) : null;
  const sales = db.sales.filter((s) => s.shop_id === shop.id);
  const recent = sales.filter(
    (s) => s.status === "completed" && now - Date.parse(s.created_at) <= THIRTY_DAYS_MS,
  );
  const lastSale = sales.reduce<string | null>(
    (latest, s) => (!latest || s.created_at > latest ? s.created_at : latest),
    null,
  );

  return {
    shopId: shop.id,
    name: shop.name,
    slug: shop.slug,
    status: shop.status,
    createdAt: shop.created_at,
    planName: plan?.name ?? null,
    subscriptionStatus: subscription?.status ?? null,
    periodEnd: subscription?.current_period_end ?? null,
    staffCount: db.profiles.filter((p) => p.shop_id === shop.id).length,
    productCount: db.products.filter((p) => p.shop_id === shop.id).length,
    salesCount30d: recent.length,
    revenue30d: Math.round(recent.reduce((sum, s) => sum + s.total, 0) * 100) / 100,
    lastSaleAt: lastSale,
  };
}

export async function listShopStats(): Promise<ShopStats[]> {
  const now = Date.now();
  return getMockStore()
    .shops.map((shop) => statsFor(shop, now))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getShopDetail(shopId: string): Promise<ShopDetail | null> {
  const db = getMockStore();
  const shop = db.shops.find((s) => s.id === shopId);
  if (!shop) return null;
  const subscription = db.subscriptions.find((s) => s.shop_id === shopId) ?? null;
  const plan = subscription ? (db.plans.find((p) => p.id === subscription.plan_id) ?? null) : null;

  return {
    shop: structuredClone(shop),
    subscription: subscription ? structuredClone(subscription) : null,
    plan: plan ? structuredClone(plan) : null,
    staff: db.profiles
      .filter((p) => p.shop_id === shopId)
      .map((p) => ({
        id: p.id,
        fullName: p.full_name,
        email: p.email,
        role: p.role,
        isActive: p.is_active,
      }))
      .sort((a, b) => a.role.localeCompare(b.role) || a.fullName.localeCompare(b.fullName)),
    stats: statsFor(shop, Date.now()),
  };
}

export async function listPlans(): Promise<Plan[]> {
  return structuredClone(getMockStore().plans).sort((a, b) => a.price_monthly - b.price_monthly);
}

export async function listActivity({
  shopId,
  page = 1,
  pageSize = 25,
}: ActivityFilter): Promise<ActivityPage> {
  const db = getMockStore();
  const filtered = db.activity_logs
    .filter((a) => !shopId || a.shop_id === shopId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const entries = filtered.slice((page - 1) * pageSize, page * pageSize).map((a) => {
    const shop = a.shop_id ? db.shops.find((s) => s.id === a.shop_id) : undefined;
    const actor = a.actor_id ? db.profiles.find((p) => p.id === a.actor_id) : undefined;
    return {
      id: a.id,
      createdAt: a.created_at,
      action: a.action,
      entityType: a.entity_type,
      entityId: a.entity_id,
      metadata: a.metadata,
      shop: shop ? { id: shop.id, name: shop.name } : null,
      actor: actor ? { id: actor.id, fullName: actor.full_name, email: actor.email } : null,
    };
  });

  return { entries, total: filtered.length, page, pageSize };
}

export async function logActivity(entry: NewActivity): Promise<void> {
  getMockStore().activity_logs.push({
    id: randomUUID(),
    shop_id: entry.shopId,
    actor_id: entry.actorId,
    action: entry.action,
    entity_type: entry.entityType ?? null,
    entity_id: entry.entityId ?? null,
    metadata: entry.metadata ?? {},
    created_at: new Date().toISOString(),
  });
}

export async function createShop(
  input: CreateShopInput,
): Promise<{ shopId: string; ownerId: string }> {
  const db = getMockStore();

  if (db.shops.some((s) => s.slug === input.slug)) {
    throw new PlatformError("This shop address (slug) is already taken", "slug");
  }
  if (db.profiles.some((p) => p.email.toLowerCase() === input.ownerEmail)) {
    throw new PlatformError("An account with this email already exists", "ownerEmail");
  }
  const plan = db.plans.find((p) => p.id === input.planId && p.is_active);
  if (!plan) throw new PlatformError("Choose an active plan", "planId");

  const now = new Date();
  const nowIso = now.toISOString();
  const shopId = randomUUID();
  const ownerId = randomUUID();
  const trial = input.trialDays > 0;
  const periodEnd = new Date(now);
  if (trial) periodEnd.setUTCDate(periodEnd.getUTCDate() + input.trialDays);
  else periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);

  db.shops.push({
    id: shopId,
    name: input.name,
    slug: input.slug,
    status: "active",
    email: input.email,
    phone: input.phone,
    address: input.address,
    currency: CURRENCY, // one platform currency
    tax_rate: input.taxRate,
    receipt_prefix: input.receiptPrefix,
    receipt_footer: null,
    next_receipt_number: 1,
    allow_negative_stock: false,
    created_at: nowIso,
    updated_at: nowIso,
  });

  db.subscriptions.push({
    id: randomUUID(),
    shop_id: shopId,
    plan_id: plan.id,
    status: trial ? "trialing" : "active",
    current_period_start: nowIso,
    current_period_end: periodEnd.toISOString(),
    created_at: nowIso,
    updated_at: nowIso,
  });

  db.profiles.push({
    id: ownerId,
    shop_id: shopId,
    role: "shop_admin",
    email: input.ownerEmail,
    full_name: input.ownerName,
    phone: null,
    is_active: true,
    max_discount_percent: 0,
    created_at: nowIso,
    updated_at: nowIso,
  });
  db.passwordHashes[ownerId] = hashPassword(input.ownerPassword);

  return { shopId, ownerId };
}

export async function setShopStatus(shopId: string, status: ShopStatus): Promise<Shop> {
  const shop = getMockStore().shops.find((s) => s.id === shopId);
  if (!shop) throw new PlatformError("Shop not found");
  shop.status = status;
  shop.updated_at = new Date().toISOString();
  return structuredClone(shop);
}

/** Deletes the shop and everything that belongs to it, like ON DELETE CASCADE. */
export async function deleteShop(shopId: string): Promise<Shop> {
  const db = getMockStore();
  const shop = db.shops.find((s) => s.id === shopId);
  if (!shop) throw new PlatformError("Shop not found");

  for (const id of db.profiles.filter((p) => p.shop_id === shopId).map((p) => p.id)) {
    delete db.passwordHashes[id];
  }

  const byShop = <T extends { shop_id: string | null }>(rows: T[]) =>
    rows.filter((r) => r.shop_id !== shopId);
  db.shops = db.shops.filter((s) => s.id !== shopId);
  db.subscriptions = byShop(db.subscriptions);
  db.profiles = byShop(db.profiles);
  db.categories = byShop(db.categories);
  db.products = byShop(db.products);
  db.product_costs = byShop(db.product_costs);
  db.customers = byShop(db.customers);
  db.shifts = byShop(db.shifts);
  db.sales = byShop(db.sales);
  db.sale_items = byShop(db.sale_items);
  db.sale_item_costs = byShop(db.sale_item_costs);
  db.inventory_movements = byShop(db.inventory_movements);
  db.activity_logs = byShop(db.activity_logs);

  return shop;
}

export async function updateSubscription(input: UpdateSubscriptionInput): Promise<void> {
  const db = getMockStore();
  const subscription = db.subscriptions.find((s) => s.shop_id === input.shopId);
  if (!subscription) throw new PlatformError("This shop has no subscription");
  if (!db.plans.some((p) => p.id === input.planId))
    throw new PlatformError("Plan not found", "planId");
  if (Date.parse(input.periodEnd) <= Date.parse(subscription.current_period_start)) {
    throw new PlatformError("The period must end after it started", "periodEnd");
  }

  subscription.plan_id = input.planId;
  subscription.status = input.status;
  subscription.current_period_end = input.periodEnd;
  subscription.updated_at = new Date().toISOString();
}

/**
 * Sets a new password for one of the shop's owners (Shop Admins). Only a
 * Shop Admin of THIS shop qualifies: never a cashier, another shop's user or
 * a Super Admin.
 */
export async function resetOwnerPassword(input: ResetOwnerPasswordInput): Promise<StaffMember> {
  const db = getMockStore();
  const owner = db.profiles.find(
    (p) => p.id === input.ownerId && p.shop_id === input.shopId && p.role === "shop_admin",
  );
  if (!owner) throw new PlatformError("Shop owner not found");
  db.passwordHashes[owner.id] = hashPassword(input.password);
  return {
    id: owner.id,
    fullName: owner.full_name,
    email: owner.email,
    role: owner.role,
    isActive: owner.is_active,
  };
}
