import { ArrowDownToLine, History, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteProductAction } from "@/actions/shop-admin/catalog";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { StockBadge } from "@/components/shop-admin/badges";
import { MovementsTable } from "@/components/shop-admin/movements-table";
import { ProductForm } from "@/components/shop-admin/product-form";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { linkButtonClass } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { formatMoney } from "@/lib/utils/format";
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
      <PageHeader
        back={{ href: "/shop/products", label: "All products" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Avatar name={product.name} size="md" />
            {product.name}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StockBadge
              trackStock={product.track_stock}
              stock={product.stock_quantity}
              threshold={product.low_stock_threshold}
              unit={product.unit}
            />
            {product.categoryName ? <Badge tone="brand">{product.categoryName}</Badge> : null}
            {product.is_active ? null : <Badge>Inactive</Badge>}
            <span>
              {formatMoney(product.sell_price)} /{product.unit}
              {product.sku ? ` · ${product.sku}` : ""}
            </span>
          </span>
        }
        actions={
          product.track_stock ? (
            <Link
              href={`/shop/inventory?product=${product.id}`}
              className={linkButtonClass.secondary}
            >
              <ArrowDownToLine className="size-4" aria-hidden /> Record stock
            </Link>
          ) : null
        }
      />

      {saved === "created" ? <Alert tone="success">Product created.</Alert> : null}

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
        shopTaxRate={shop.tax_rate}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent stock movements"
            icon={History}
            description="Last 10 changes to this product's stock"
          />
          <MovementsTable movements={movements} compact />
        </Card>

        <Card className="border-rose-200 bg-rose-50/30">
          <CardHeader title="Danger zone" icon={ShieldAlert} />
          <CardBody className="space-y-3">
            <p className="text-sm text-slate-600">
              Past receipts keep the product name. To stop selling it but keep its history, switch
              off &ldquo;Available for sale&rdquo; instead.
            </p>
            <ConfirmActionForm
              action={deleteProductAction}
              fields={{ productId: product.id }}
              label="Delete product…"
              title={`Delete "${product.name}"?`}
              warning="The product and its stock history are deleted permanently. Past receipts keep the product name."
              confirmLabel="Delete product"
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
