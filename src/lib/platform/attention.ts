import type { ShopStats } from "@/services/platform";

export const RENEWAL_WARNING_DAYS = 7;

export type AttentionItem = { shop: ShopStats; reasons: string[] };

/**
 * Shops the platform owner should look at: suspended, unpaid, expired,
 * cancelled, or with a billing period that ends within RENEWAL_WARNING_DAYS.
 */
export function shopsNeedingAttention(
  shops: ShopStats[],
  now: number = Date.now(),
): AttentionItem[] {
  const soon = now + RENEWAL_WARNING_DAYS * 24 * 60 * 60 * 1000;

  return shops
    .map((shop) => {
      const reasons: string[] = [];
      if (shop.status === "suspended") reasons.push("Suspended");
      if (shop.subscriptionStatus === "past_due") reasons.push("Payment past due");
      if (shop.subscriptionStatus === "expired") reasons.push("Subscription expired");
      if (shop.subscriptionStatus === "cancelled") reasons.push("Subscription cancelled");
      if (!shop.subscriptionStatus) reasons.push("No subscription");

      const end = shop.periodEnd ? Date.parse(shop.periodEnd) : null;
      if (
        end !== null &&
        shop.subscriptionStatus !== "cancelled" &&
        shop.subscriptionStatus !== "expired"
      ) {
        if (end < now) reasons.push("Billing period has ended");
        else if (end <= soon) {
          reasons.push(
            shop.subscriptionStatus === "trialing"
              ? "Trial ends within 7 days"
              : "Renews within 7 days",
          );
        }
      }
      return { shop, reasons };
    })
    .filter((item) => item.reasons.length > 0);
}

/** Revenue totals grouped by currency (shops can use different currencies). */
export function revenueByCurrency(shops: ShopStats[]): { currency: string; amount: number }[] {
  const totals = new Map<string, number>();
  for (const shop of shops) {
    totals.set(shop.currency, (totals.get(shop.currency) ?? 0) + shop.revenue30d);
  }
  return [...totals.entries()]
    .map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => b.amount - a.amount);
}
