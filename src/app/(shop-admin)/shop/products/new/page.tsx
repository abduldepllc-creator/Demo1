import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { EMPTY_PRODUCT, ProductForm } from "@/components/shop-admin/product-form";
import { Alert } from "@/components/ui/alert";
import { Card, CardBody } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { getPlanUsage, getShop, listCategories } from "@/services/shop";

export const metadata: Metadata = { title: "New product · Multi-Tenant POS" };

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="New product" />
      <Suspense fallback={<PageSkeleton />}>
        <NewProduct />
      </Suspense>
    </>
  );
}

async function NewProduct() {
  const user = await requireShopRole(["shop_admin"]);
  const [shop, categories, usage] = await Promise.all([
    getShop(user.shop.id),
    listCategories(user.shop.id),
    getPlanUsage(user.shop.id),
  ]);
  const atLimit = usage.maxProducts !== null && usage.productCount >= usage.maxProducts;

  return (
    <Card className="max-w-3xl">
      <CardBody className="py-6">
        {atLimit ? (
          <Alert tone="warning" className="mb-6">
            You have reached the {usage.maxProducts}-product limit of your {usage.planName} plan.
            Ask the platform to upgrade your plan to add more.
          </Alert>
        ) : null}
        <ProductForm
          initial={EMPTY_PRODUCT}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          currency={shop.currency}
          shopTaxRate={shop.tax_rate}
        />
      </CardBody>
    </Card>
  );
}
