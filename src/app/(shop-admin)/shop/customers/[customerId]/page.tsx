import { Banknote, ReceiptText, ShieldAlert, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteCustomerAction } from "@/actions/shop-admin/operations";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CustomerForm } from "@/components/shop-admin/forms";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { formatMoney } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getCustomer } from "@/services/shop";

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
  const [customer] = await Promise.all([getCustomer(user.shop.id, customerId)]);
  if (!customer) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/shop/customers", label: "All customers" }}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={customer.name} />
            {customer.name}
          </span>
        }
        description={[customer.phone, customer.email].filter(Boolean).join(" · ") || undefined}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard label="Purchases" value={customer.salesCount} icon={ReceiptText} tone="info" />
        <StatCard
          label="Total spent"
          value={formatMoney(customer.totalSpent)}
          icon={Banknote}
          tone="success"
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Details" icon={UserRound} />
          <CardBody>
            <CustomerForm customer={customer} />
          </CardBody>
        </Card>
        <Card className="border-rose-200 bg-rose-50/30 lg:self-start">
          <CardHeader title="Danger zone" icon={ShieldAlert} />
          <CardBody className="space-y-3">
            <p className="text-sm text-slate-600">
              Their past sales are kept, without the customer name.
            </p>
            <ConfirmActionForm
              action={deleteCustomerAction}
              fields={{ customerId: customer.id }}
              label="Delete customer…"
              title={`Delete ${customer.name}?`}
              warning="Their past sales are kept, without the customer name."
              confirmLabel="Delete customer"
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
