import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { StockBadge } from "@/components/shop-admin/badges";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getPlanUsage, getShop, listCategories, listProducts } from "@/services/shop";

export const metadata: Metadata = { title: "Products · Multi-Tenant POS" };

export default function ProductsPage({ searchParams }: PageProps<"/shop/products">) {
  return (
    <>
      <PageHeader
        title="Products"
        description="Everything you sell, with prices, cost and stock."
        actions={
          <Link href="/shop/products/new" className={linkButtonClass.primary}>
            New product
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Products({ searchParams }: Pick<PageProps<"/shop/products">, "searchParams">) {
  const user = await requireShopRole(["shop_admin"]);
  const params = await searchParams;
  const q = str(params.q) ?? "";
  const category = str(params.category) ?? "";
  const status =
    (["active", "inactive", "all"] as const).find((s) => s === params.status) ?? "active";

  const [shop, categories, products, usage] = await Promise.all([
    getShop(user.shop.id),
    listCategories(user.shop.id),
    listProducts(user.shop.id, {
      search: q,
      categoryId: isUuid(category) ? category : undefined,
      status,
      lowStockOnly: params.low === "1",
    }),
    getPlanUsage(user.shop.id),
  ]);

  return (
    <div className="space-y-4">
      {params.deleted ? <Alert tone="info">Product deleted.</Alert> : null}
      {usage.maxProducts !== null ? (
        <p className="text-xs text-slate-500">
          {usage.productCount} of {usage.maxProducts} products used on your {usage.planName} plan.
        </p>
      ) : null}

      <form className="flex flex-wrap items-end gap-3" action="/shop/products">
        <div className="w-64">
          <label htmlFor="q" className="mb-1.5 block text-sm font-medium text-slate-700">
            Search
          </label>
          <Input id="q" name="q" defaultValue={q} placeholder="Name, SKU or barcode" />
        </div>
        <div className="w-48">
          <label htmlFor="category" className="mb-1.5 block text-sm font-medium text-slate-700">
            Category
          </label>
          <select id="category" name="category" defaultValue={category} className={selectClass}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="w-40">
          <label htmlFor="status" className="mb-1.5 block text-sm font-medium text-slate-700">
            Show
          </label>
          <select id="status" name="status" defaultValue={status} className={selectClass}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="all">All</option>
          </select>
        </div>
        <label className="flex h-10 items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            name="low"
            value="1"
            defaultChecked={params.low === "1"}
            className="size-4"
          />
          Low stock only
        </label>
        <Button type="submit" variant="secondary">
          Apply
        </Button>
      </form>

      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Product</TH>
              <TH>Category</TH>
              <TH className="text-right">Price</TH>
              <TH className="text-right">Cost</TH>
              <TH className="text-right">Margin</TH>
              <TH>Stock</TH>
            </tr>
          </THead>
          <TBody>
            {products.length === 0 ? (
              <EmptyRow colSpan={6}>No products match.</EmptyRow>
            ) : (
              products.map((p) => {
                const margin =
                  p.sell_price > 0 ? ((p.sell_price - p.costPrice) / p.sell_price) * 100 : null;
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <TD>
                      <Link
                        href={`/shop/products/${p.id}`}
                        className="font-medium text-slate-900 hover:underline"
                      >
                        {p.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {[p.sku, p.barcode].filter(Boolean).join(" · ") || "—"}
                        {p.is_active ? null : (
                          <Badge className="ml-2" tone="neutral">
                            Inactive
                          </Badge>
                        )}
                      </p>
                    </TD>
                    <TD>{p.categoryName ?? "—"}</TD>
                    <TD className="text-right">
                      {formatMoney(p.sell_price, shop.currency)}
                      <span className="text-xs text-slate-500"> /{p.unit}</span>
                    </TD>
                    <TD className="text-right text-slate-500">
                      {formatMoney(p.costPrice, shop.currency)}
                    </TD>
                    <TD
                      className={`text-right ${margin !== null && margin < 0 ? "text-red-600" : ""}`}
                    >
                      {margin === null ? "—" : `${margin.toFixed(1)}%`}
                    </TD>
                    <TD>
                      <StockBadge
                        trackStock={p.track_stock}
                        stock={p.stock_quantity}
                        threshold={p.low_stock_threshold}
                        unit={p.unit}
                      />
                    </TD>
                  </tr>
                );
              })
            )}
          </TBody>
        </Table>
      </Card>
      <p className="text-xs text-slate-500">{products.length} product(s)</p>
    </div>
  );
}
