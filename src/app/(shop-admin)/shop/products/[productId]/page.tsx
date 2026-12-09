import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteProductAction } from "@/actions/shop-admin/catalog";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { StockBadge } from "@/components/shop-admin/badges";
import { MovementsTable } from "@/components/shop-admin/movements-table";
import { ProductForm } from "@/components/shop-admin/product-form";
import { Alert } from "@/components/ui/alert";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { isUuid } from "@/lib/utils/ids";
import { getProduct, getShop, listCategories, listMovements } from "@/services/shop";

export const metadata: Metadata = { title: "Product · Multi-Tenant POS" };

export default function ProductPage(props: PageProps<"/shop/products/[productId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Product {...props} />
    </Suspense>
  );
}

async function Product({ params, searchParams }: PageProps<"/shop/products/[productId]">) {
  const user = await requireShopRole(["shop_admin"]);
  const [{ productId }, { saved }] = await Promise.all([params, searchParams]);
  if (!isUuid(productId)) notFound();

  const [shop, product, categories, movements] = await Promise.all([
    getShop(user.shop.id),
    getProduct(user.shop.id, productId),
    listCategories(user.shop.id),
    listMovements(user.shop.id, { productId, limit: 10 }),
  ]);
  if (!product) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/shop/products" className="text-sm text-slate-500 hover:underline">
          ← All products
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{product.name}</h1>
          <StockBadge
            trackStock={product.track_stock}
            stock={product.stock_quantity}
            threshold={product.low_stock_threshold}
            unit={product.unit}
          />
        </div>
      </div>

      {saved === "created" ? <Alert tone="info">Product created.</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardBody className="py-6">
            <ProductForm
              initial={{
                id: product.id,
                name: product.name,
                sku: product.sku ?? "",
                barcode: product.barcode ?? "",
                categoryId: product.category_id ?? "",
                unit: product.unit,
                sellPrice: String(product.sell_price),
                costPrice: String(product.costPrice),
                taxRate: product.tax_rate === null ? "" : String(product.tax_rate),
                lowStockThreshold: String(product.low_stock_threshold),
                trackStock: product.track_stock,
                isActive: product.is_active,
              }}
              categories={categories.map((c) => ({ id: c.id, name: c.name }))}
              currency={shop.currency}
              shopTaxRate={shop.tax_rate}
            />
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Recent stock movements"
              action={
                product.track_stock ? (
                  <Link
                    href={`/shop/inventory?product=${product.id}`}
                    className="text-sm text-slate-600 hover:underline"
                  >
                    Record
                  </Link>
                ) : undefined
              }
            />
            <MovementsTable movements={movements} compact />
          </Card>

          <Card className="border-red-200">
            <CardHeader title="Delete product" />
            <CardBody>
              <p className="mb-3 text-sm text-slate-600">
                Past receipts keep the product name. To stop selling it but keep its history, untick
                &ldquo;Available for sale&rdquo; instead.
              </p>
              <ConfirmActionForm
                action={deleteProductAction}
                fields={{ productId: product.id }}
                label="Delete product…"
                warning={`Delete "${product.name}" and its stock history permanently?`}
              />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
