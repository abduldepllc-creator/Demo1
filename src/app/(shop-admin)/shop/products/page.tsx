import { ChevronRight, Package, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { StockBadge } from "@/components/shop-admin/badges";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import { formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getPlanUsage, listCategories, listProducts } from "@/services/shop";

export const metadata: Metadata = { title: "Products · Multi-Tenant POS" };

export default function ProductsPage({ searchParams }: PageProps<"/shop/products">) {
  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Products"
        description="Everything you sell, with prices, cost and stock."
        actions={
          <Link href="/shop/products/new" className={linkButtonClass.primary}>
            <Plus className="size-4" aria-hidden /> New product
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

function MarginChip({ margin }: { margin: number | null }) {
  if (margin === null) return <span className="text-slate-400">—</span>;
  const tone = margin >= 30 ? "success" : margin >= 10 ? "warning" : "danger";
  return <Badge tone={tone}>{margin.toFixed(1)}%</Badge>;
}

async function Products({ searchParams }: Pick<PageProps<"/shop/products">, "searchParams">) {
  const user = await requireShopRole(["shop_admin"]);
  const params = await searchParams;
  const q = str(params.q) ?? "";
  const category = str(params.category) ?? "";
  const status =
    (["active", "inactive", "all"] as const).find((s) => s === params.status) ?? "active";
  const lowOnly = params.low === "1";

  const [categories, products, usage] = await Promise.all([
    listCategories(user.shop.id),
    listProducts(user.shop.id, {
      search: q,
      categoryId: isUuid(category) ? category : undefined,
      status,
      lowStockOnly: lowOnly,
    }),
    getPlanUsage(user.shop.id),
  ]);
  const filtered = Boolean(q || category || status !== "active" || lowOnly);

  return (
    <div className="space-y-4">
      {params.deleted ? <Alert tone="success">Product deleted.</Alert> : null}

      {usage.maxProducts !== null ? (
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <div className="h-1.5 w-40 rounded-full bg-slate-200" aria-hidden>
            <div
              className={cn(
                "h-1.5 rounded-full",
                usage.productCount / usage.maxProducts >= 0.9 ? "bg-amber-500" : "bg-brand-500",
              )}
              style={{ width: `${Math.min((usage.productCount / usage.maxProducts) * 100, 100)}%` }}
            />
          </div>
          {usage.productCount} of {usage.maxProducts} products used on your {usage.planName} plan
        </div>
      ) : null}

      <Card>
        {/* Toolbar: plain GET form, so filters live in the URL */}
        <form
          action="/shop/products"
          className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3"
          role="search"
        >
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              name="q"
              defaultValue={q}
              placeholder="Name, SKU or barcode"
              aria-label="Search products"
              className="pl-9"
            />
          </div>
          <select
            name="category"
            defaultValue={category}
            aria-label="Category"
            className={cn(selectClass, "w-full sm:w-44")}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            name="status"
            defaultValue={status}
            aria-label="Show"
            className={cn(selectClass, "w-full sm:w-36")}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="all">All</option>
          </select>
          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700 has-checked:border-amber-300 has-checked:bg-amber-50">
            <input
              type="checkbox"
              name="low"
              value="1"
              defaultChecked={lowOnly}
              className="size-4 accent-amber-500"
            />
            Low stock only
          </label>
          <Button type="submit" variant="secondary">
            Apply
          </Button>
          {filtered ? (
            <Link
              href="/shop/products"
              className="text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              Clear
            </Link>
          ) : null}
        </form>

        {products.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <span className="rounded-full bg-slate-100 p-3 text-slate-400">
              <Package className="size-5" aria-hidden />
            </span>
            <p className="text-sm text-slate-500">
              {filtered ? "No products match your filters." : "No products yet."}
            </p>
            {filtered ? null : (
              <Link
                href="/shop/products/new"
                className="text-brand-600 hover:text-brand-700 text-sm font-medium"
              >
                Add your first product
              </Link>
            )}
          </div>
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Product</TH>
                <TH>Category</TH>
                <TH className="text-right">Price</TH>
                <TH className="text-right">Cost</TH>
                <TH className="text-right">Margin</TH>
                <TH>Stock</TH>
                <TH>
                  <span className="sr-only">Open</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {products.map((p) => {
                const margin =
                  p.sell_price > 0 ? ((p.sell_price - p.costPrice) / p.sell_price) * 100 : null;
                return (
                  <tr
                    key={p.id}
                    className={cn("group hover:bg-slate-50/80", !p.is_active && "opacity-70")}
                  >
                    <TD>
                      <Link href={`/shop/products/${p.id}`} className="flex items-center gap-3">
                        <Avatar name={p.name} size="sm" />
                        <span className="min-w-0">
                          <span className="group-hover:text-brand-700 block font-medium whitespace-nowrap text-slate-900">
                            {p.name}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {[p.sku, p.barcode].filter(Boolean).join(" · ") || "No code"}
                          </span>
                        </span>
                        {p.is_active ? null : <Badge>Inactive</Badge>}
                      </Link>
                    </TD>
                    <TD>
                      {p.categoryName ? (
                        <Badge tone="brand">{p.categoryName}</Badge>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </TD>
                    <TD className="text-right whitespace-nowrap tabular-nums">
                      <span className="font-medium text-slate-900">
                        {formatMoney(p.sell_price)}
                      </span>
                      <span className="text-xs text-slate-500"> /{p.unit}</span>
                    </TD>
                    <TD className="text-right whitespace-nowrap text-slate-500 tabular-nums">
                      {formatMoney(p.costPrice)}
                    </TD>
                    <TD className="text-right">
                      <MarginChip margin={margin} />
                    </TD>
                    <TD>
                      <StockBadge
                        trackStock={p.track_stock}
                        stock={p.stock_quantity}
                        threshold={p.low_stock_threshold}
                        unit={p.unit}
                      />
                    </TD>
                    <TD className="w-8 pr-4">
                      <ChevronRight
                        className="size-4 text-slate-300 group-hover:text-slate-500"
                        aria-hidden
                      />
                    </TD>
                  </tr>
                );
              })}
            </TBody>
          </Table>
        )}
      </Card>
      <p className="text-xs text-slate-500">{products.length} product(s)</p>
    </div>
  );
}
