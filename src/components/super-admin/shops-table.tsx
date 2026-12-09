import Link from "next/link";
import { Table, TBody, TD, TH, THead, EmptyRow } from "@/components/ui/table";
import { formatDate, formatMoney, formatNumber } from "@/lib/utils/format";
import type { ShopStats } from "@/services/platform";
import { ShopStatusBadge, SubscriptionStatusBadge } from "./status-badges";

export function ShopsTable({ shops, compact = false }: { shops: ShopStats[]; compact?: boolean }) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>Shop</TH>
          <TH>Status</TH>
          <TH>Plan</TH>
          {compact ? null : <TH className="text-right">Staff</TH>}
          {compact ? null : <TH className="text-right">Products</TH>}
          <TH className="text-right">Sales (30d)</TH>
          <TH className="text-right">Revenue (30d)</TH>
          {compact ? null : <TH>Last sale</TH>}
        </tr>
      </THead>
      <TBody>
        {shops.length === 0 ? (
          <EmptyRow colSpan={compact ? 5 : 8}>No shops yet.</EmptyRow>
        ) : (
          shops.map((shop) => (
            <tr key={shop.shopId} className="hover:bg-slate-50">
              <TD>
                <Link
                  href={`/admin/shops/${shop.shopId}`}
                  className="font-medium text-slate-900 hover:underline"
                >
                  {shop.name}
                </Link>
                <p className="text-xs text-slate-500">{shop.slug}</p>
              </TD>
              <TD>
                <ShopStatusBadge status={shop.status} />
              </TD>
              <TD>
                <div className="flex items-center gap-2">
                  <span>{shop.planName ?? "—"}</span>
                  <SubscriptionStatusBadge status={shop.subscriptionStatus} />
                </div>
              </TD>
              {compact ? null : <TD className="text-right">{shop.staffCount}</TD>}
              {compact ? null : <TD className="text-right">{shop.productCount}</TD>}
              <TD className="text-right">{formatNumber(shop.salesCount30d)}</TD>
              <TD className="text-right font-medium">
                {formatMoney(shop.revenue30d, shop.currency)}
              </TD>
              {compact ? null : <TD>{formatDate(shop.lastSaleAt)}</TD>}
            </tr>
          ))
        )}
      </TBody>
    </Table>
  );
}
