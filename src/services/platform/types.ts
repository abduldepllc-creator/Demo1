import type {
  AppRole,
  Plan,
  Shop,
  ShopStatus,
  Subscription,
  SubscriptionStatus,
} from "@/types/models";
import { UserError } from "@/lib/errors";
import type { Json } from "@/types/database";

/** One row of the platform shop list (same figures as get_platform_stats()). */
export type ShopStats = {
  shopId: string;
  name: string;
  slug: string;
  status: ShopStatus;
  currency: string;
  createdAt: string;
  planName: string | null;
  subscriptionStatus: SubscriptionStatus | null;
  periodEnd: string | null;
  staffCount: number;
  productCount: number;
  salesCount30d: number;
  revenue30d: number;
  lastSaleAt: string | null;
};

export type StaffMember = {
  id: string;
  fullName: string;
  email: string;
  role: AppRole;
  isActive: boolean;
};

export type ShopDetail = {
  shop: Shop;
  subscription: Subscription | null;
  plan: Plan | null;
  staff: StaffMember[];
  stats: ShopStats;
};

export type ActivityEntry = {
  id: string;
  createdAt: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Json;
  shop: { id: string; name: string } | null;
  actor: { id: string; fullName: string; email: string } | null;
};

export type ActivityPage = {
  entries: ActivityEntry[];
  total: number;
  page: number;
  pageSize: number;
};

export type ActivityFilter = { shopId?: string; page?: number; pageSize?: number };

export type NewActivity = {
  actorId: string;
  shopId: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, Json>;
};

/** A user-facing failure in the platform services. Anything else is a bug. */
export class PlatformError extends UserError {}
