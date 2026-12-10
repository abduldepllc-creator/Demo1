import {
  AlertTriangle,
  ArrowDownToLine,
  Coins,
  History,
  PackageX,
  SlidersHorizontal,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { StockBadge } from "@/components/shop-admin/badges";
import { MovementForm } from "@/components/shop-admin/forms";
import { MovementsTable } from "@/components/shop-admin/movements-table";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import { formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { listMovements, listProducts } from "@/services/shop";

export const metadata: Metadata = { title: "Inventory · Multi-Tenant POS" };

export default function InventoryPage({ searchParams }: PageProps<"/shop/inventory">) {
  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Inventory"
        description="Stock levels, deliveries, damage and stock counts. Every change is recorded."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Inventory searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Inventory({ searchParams }: Pick<PageProps<"/shop/inventory">, "searchParams">) {
  const user = await requireShopRole(["shop_admin"]);
  const { product } = await searchParams;
  const productId = isUuid(product) ? product : undefined;

  const [products, movements] = await Promise.all([
    listProducts(user.shop.id, { status: "all" }),
    listMovements(user.shop.id, { productId, limit: 30 }),
  ]);
  const tracked = products.filter((p) => p.track_stock);
  const low = tracked.filter(
    (p) => p.stock_quantity > 0 && p.stock_quantity <= p.low_stock_threshold,
  );
  const out = tracked.filter((p) => p.stock_quantity <= 0);
  const stockValue = tracked.reduce(
    (sum, p) => sum + Math.max(p.stock_quantity, 0) * p.costPrice,
    0,
  );
  // Out of stock first, then low, then the rest.
  const sorted = [...tracked].sort(
    (a, b) =>
      Number(a.stock_quantity > a.low_stock_threshold) -
        Number(b.stock_quantity > b.low_stock_threshold) || a.stock_quantity - b.stock_quantity,
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Stock value (at cost)"
          value={formatMoney(stockValue)}
          icon={Coins}
          tone="brand"
          hint={`${tracked.length} products tracked`}
        />
        <StatCard
          label="Low stock"
          value={low.length}
          icon={AlertTriangle}
          tone={low.length ? "warning" : "neutral"}
          hint="At or below the alert level"
        />
        <StatCard
          label="Out of stock"
          value={out.length}
          icon={PackageX}
          tone={out.length ? "danger" : "neutral"}
          hint={out.length ? "Cannot be sold" : "Everything is in stock"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Stock levels"
            icon={SlidersHorizontal}
            description="Lowest first · click a product to record a change"
          />
          <Table>
            <THead>
              <tr>
                <TH>Product</TH>
                <TH>Stock</TH>
                <TH className="w-32">Level</TH>
                <TH className="text-right">Alert at</TH>
                <TH className="text-right">Value at cost</TH>
              </tr>
            </THead>
            <TBody>
              {sorted.length === 0 ? (
                <EmptyRow colSpan={5}>No products track stock.</EmptyRow>
              ) : (
                sorted.map((p) => {
                  const level = Math.max(p.low_stock_threshold * 2, 1);
                  const pct = Math.min((Math.max(p.stock_quantity, 0) / level) * 100, 100);
                  const bar =
                    p.stock_quantity <= 0
                      ? "bg-rose-500"
                      : p.stock_quantity <= p.low_stock_threshold
                        ? "bg-amber-400"
                        : "bg-emerald-500";
                  return (
                    <tr
                      key={p.id}
                      className={cn(
                        p.is_active ? "" : "opacity-60",
                        p.id === productId && "bg-brand-50/60",
                      )}
                    >
                      <TD>
                        <Link
                          href={`/shop/inventory?product=${p.id}`}
                          className="hover:text-brand-700 flex items-center gap-3 font-medium whitespace-nowrap text-slate-900"
                        >
                          <Avatar name={p.name} size="sm" />
                          {p.name}
                        </Link>
                      </TD>
                      <TD>
                        <StockBadge
                          trackStock={p.track_stock}
                          stock={p.stock_quantity}
                          threshold={p.low_stock_threshold}
                          unit={p.unit}
                        />
                      </TD>
                      <TD>
                        <div className="h-1.5 rounded-full bg-slate-100" aria-hidden>
                          <div
                            className={cn("h-1.5 rounded-full", bar)}
                            style={{ width: `${Math.max(pct, p.stock_quantity > 0 ? 4 : 0)}%` }}
                          />
                        </div>
                      </TD>
                      <TD className="text-right tabular-nums">{p.low_stock_threshold}</TD>
                      <TD className="text-right whitespace-nowrap tabular-nums">
                        {formatMoney(Math.max(p.stock_quantity, 0) * p.costPrice)}
                      </TD>
                    </tr>
                  );
                })
              )}
            </TBody>
          </Table>
        </Card>

        <Card className="lg:sticky lg:top-8 lg:self-start">
          <CardHeader
            title="Record stock change"
            icon={ArrowDownToLine}
            description="Deliveries, damage and stock counts"
          />
          <CardBody>
            <MovementForm
              key={productId ?? "all"}
              products={tracked
                .filter((p) => p.is_active)
                .map((p) => ({ id: p.id, name: p.name, unit: p.unit, stock: p.stock_quantity }))}
              defaultProductId={productId}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={
            productId
              ? `Movements: ${products.find((p) => p.id === productId)?.name ?? ""}`
              : "Recent movements"
          }
          icon={History}
          action={
            productId ? (
              <Link
                href="/shop/inventory"
                className="text-brand-600 hover:text-brand-700 text-sm font-medium"
              >
                Show all products
              </Link>
            ) : undefined
          }
        />
        <MovementsTable movements={movements} />
      </Card>
    </div>
  );
}
