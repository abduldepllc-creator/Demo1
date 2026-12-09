import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteCustomerAction } from "@/actions/shop-admin/operations";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CustomerForm } from "@/components/shop-admin/forms";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getCustomer, getShop } from "@/services/shop";

export const metadata: Metadata = { title: "Customer · Multi-Tenant POS" };

export default function CustomerPage(props: PageProps<"/shop/customers/[customerId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Customer {...props} />
    </Suspense>
  );
}

async function Customer({ params }: PageProps<"/shop/customers/[customerId]">) {
  const user = await requireShopRole(["shop_admin"]);
  const { customerId } = await params;
  if (!isUuid(customerId)) notFound();
  const [shop, customer] = await Promise.all([
    getShop(user.shop.id),
    getCustomer(user.shop.id, customerId),
  ]);
  if (!customer) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/shop/customers" className="text-sm text-slate-500 hover:underline">
          ← All customers
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          {customer.name}
        </h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Purchases" value={customer.salesCount} />
        <StatCard label="Total spent" value={formatMoney(customer.totalSpent, shop.currency)} />
      </div>
      <Card>
        <CardHeader title="Details" />
        <CardBody>
          <CustomerForm customer={customer} />
        </CardBody>
      </Card>
      <Card className="border-red-200">
        <CardHeader title="Delete customer" />
        <CardBody>
          <ConfirmActionForm
            action={deleteCustomerAction}
            fields={{ customerId: customer.id }}
            label="Delete customer…"
            warning="Their past sales are kept, without the customer name."
          />
        </CardBody>
      </Card>
    </div>
  );
}
