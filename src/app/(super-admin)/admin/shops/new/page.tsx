import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CreateShopForm } from "@/components/super-admin/create-shop-form";
import { Card, CardBody } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/dal";
import { listPlans } from "@/services/platform";

export const metadata: Metadata = { title: "New shop · Multi-Tenant POS" };

export default function NewShopPage() {
  return (
    <>
      <PageHeader
        title="New shop"
        description="Creates the shop, its subscription and the owner's Shop Admin account."
      />
      <Suspense fallback={<PageSkeleton />}>
        <NewShop />
      </Suspense>
    </>
  );
}

async function NewShop() {
  await requireRole(["super_admin"]);
  const plans = (await listPlans()).filter((p) => p.is_active);

  return (
    <Card className="max-w-3xl">
      <CardBody className="py-6">
        <CreateShopForm
          plans={plans.map((p) => ({ id: p.id, name: p.name, priceMonthly: p.price_monthly }))}
        />
      </CardBody>
    </Card>
  );
}
