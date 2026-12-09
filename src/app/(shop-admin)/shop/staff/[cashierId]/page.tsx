import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteCashierAction } from "@/actions/shop-admin/operations";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { EditCashierForm, ResetPasswordForm } from "@/components/shop-admin/forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { formatDate } from "@/lib/utils/format";
import { isUuid } from "@/lib/utils/ids";
import { getCashier } from "@/services/shop";

export const metadata: Metadata = { title: "Cashier · Multi-Tenant POS" };

export default function CashierPage(props: PageProps<"/shop/staff/[cashierId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Cashier {...props} />
    </Suspense>
  );
}

async function Cashier({ params }: PageProps<"/shop/staff/[cashierId]">) {
  const user = await requireShopRole(["shop_admin"]);
  const { cashierId } = await params;
  if (!isUuid(cashierId)) notFound();
  // Only cashiers of THIS shop are found; anyone else is a 404.
  const cashier = await getCashier(user.shop.id, cashierId);
  if (!cashier) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/shop/staff" className="text-sm text-slate-500 hover:underline">
          ← All staff
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {cashier.fullName}
          </h1>
          {cashier.isActive ? <Badge tone="success">Active</Badge> : <Badge>Deactivated</Badge>}
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {cashier.email} · cashier since {formatDate(cashier.createdAt)}
        </p>
      </div>

      <Card>
        <CardHeader title="Details and permissions" />
        <CardBody>
          <EditCashierForm cashier={cashier} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Reset password" description="For when the cashier forgot it." />
        <CardBody>
          <ResetPasswordForm cashierId={cashier.id} />
        </CardBody>
      </Card>

      <Card className="border-red-200">
        <CardHeader title="Delete cashier" />
        <CardBody>
          <p className="mb-3 text-sm text-slate-600">
            Their past sales are kept. To block access temporarily, untick &ldquo;Active&rdquo;
            instead.
          </p>
          <ConfirmActionForm
            action={deleteCashierAction}
            fields={{ cashierId: cashier.id }}
            label="Delete cashier…"
            warning={`Delete ${cashier.fullName}'s account permanently?`}
          />
        </CardBody>
      </Card>
    </div>
  );
}
