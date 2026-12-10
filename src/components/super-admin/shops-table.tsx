import { ChevronRight, Store } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { formatDate, formatMoney, formatNumber } from "@/lib/utils/format";
import type { ShopStats } from "@/services/platform";
import { ShopStatusBadge, SubscriptionStatusBadge } from "./status-badges";

export function ShopsTable({
  shops,
  compact = false,
  emptyText = "No shops yet.",
}: {
  shops: ShopStats[];
  compact?: boolean;
  emptyText?: string;
}) {
  if (shops.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <span className="rounded-full bg-slate-100 p-3 text-slate-400">
          <Store className="size-5" aria-hidden />
        </span>
        <p className="text-sm text-slate-500">{emptyText}</p>
      </div>
    );
  }

  return (
    <Table>
      <THead>
        <tr>
          <TH>Shop</TH>
          <TH>Status</TH>
          <TH>Plan</TH>
          {compact ? null : <TH className="text-right">Staff</TH>}
          {compact ? null : <TH className="text-right">Products</TH>}
          {compact ? null : <TH className="text-right">Sales (30d)</TH>}
          <TH className="text-right">Revenue (30d)</TH>
          {compact ? null : <TH>Last sale</TH>}
          <TH>
            <span className="sr-only">Open</span>
          </TH>
        </tr>
      </THead>
      <TBody>
        {shops.map((shop) => (
          <tr key={shop.shopId} className="group transition-colors hover:bg-slate-50/80">
            <TD>
              <Link href={`/admin/shops/${shop.shopId}`} className="flex items-center gap-3">
                <Avatar name={shop.name} size="sm" />
                <span className="min-w-0">
                  <span className="group-hover:text-brand-700 block font-medium whitespace-nowrap text-slate-900">
                    {shop.name}
                  </span>
                  <span className="block text-xs text-slate-500">{shop.slug}</span>
                </span>
              </Link>
            </TD>
            <TD>
              <ShopStatusBadge status={shop.status} />
            </TD>
            <TD>
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-slate-700">{shop.planName ?? "—"}</span>
                <SubscriptionStatusBadge status={shop.subscriptionStatus} />
              </div>
            </TD>
            {compact ? null : <TD className="text-right tabular-nums">{shop.staffCount}</TD>}
            {compact ? null : <TD className="text-right tabular-nums">{shop.productCount}</TD>}
            {compact ? null : (
              <TD className="text-right tabular-nums">{formatNumber(shop.salesCount30d)}</TD>
            )}
            <TD className="text-right font-medium whitespace-nowrap text-slate-900 tabular-nums">
              {formatMoney(shop.revenue30d)}
            </TD>
            {compact ? null : (
              <TD className="whitespace-nowrap text-slate-500">{formatDate(shop.lastSaleAt)}</TD>
            )}
            <TD className="w-8 pr-4 text-right">
              <ChevronRight
                className="size-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500"
                aria-hidden
              />
            </TD>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}
