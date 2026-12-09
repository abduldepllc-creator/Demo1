import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { StockBadge } from "@/components/shop-admin/badges";
import { MovementForm } from "@/components/shop-admin/forms";
import { MovementsTable } from "@/components/shop-admin/movements-table";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getShop, listMovements, listProducts } from "@/services/shop";

export const metadata: Metadata = { title: "Inventory · Multi-Tenant POS" };

export default function InventoryPage({ searchParams }: PageProps<"/shop/inventory">) {
  return (
    <>
      <PageHeader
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

  const [shop, products, movements] = await Promise.all([
    getShop(user.shop.id),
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
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Stock value (at cost)" value={formatMoney(stockValue, shop.currency)} />
        <StatCard label="Low stock" value={low.length} hint="At or below the alert level" />
        <StatCard label="Out of stock" value={out.length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Stock levels" description="Lowest first" />
          <Table>
            <THead>
              <tr>
                <TH>Product</TH>
                <TH>Stock</TH>
                <TH className="text-right">Alert at</TH>
                <TH className="text-right">Value at cost</TH>
              </tr>
            </THead>
            <TBody>
              {sorted.length === 0 ? (
                <EmptyRow colSpan={4}>No products track stock.</EmptyRow>
              ) : (
                sorted.map((p) => (
                  <tr key={p.id} className={p.is_active ? "" : "opacity-60"}>
                    <TD>
                      <Link
                        href={`/shop/inventory?product=${p.id}`}
                        className="font-medium text-slate-900 hover:underline"
                      >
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
                    <TD className="text-right">{p.low_stock_threshold}</TD>
                    <TD className="text-right">
                      {formatMoney(Math.max(p.stock_quantity, 0) * p.costPrice, shop.currency)}
                    </TD>
                  </tr>
                ))
              )}
            </TBody>
          </Table>
        </Card>

        <Card>
          <CardHeader title="Record stock change" />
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
          action={
            productId ? (
              <Link href="/shop/inventory" className="text-sm text-slate-600 hover:underline">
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
