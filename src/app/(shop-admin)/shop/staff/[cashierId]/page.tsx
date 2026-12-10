import { KeyRound, ShieldAlert, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteCashierAction } from "@/actions/shop-admin/operations";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { EditCashierForm, ResetPasswordForm } from "@/components/shop-admin/forms";
import { Avatar } from "@/components/ui/avatar";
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
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/shop/staff", label: "All staff" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Avatar name={cashier.fullName || cashier.email} />
            {cashier.fullName}
            {cashier.isActive ? (
              <Badge tone="success" dot>
                Active
              </Badge>
            ) : (
              <Badge tone="danger" dot>
                Deactivated
              </Badge>
            )}
          </span>
        }
        description={`${cashier.email} · cashier since ${formatDate(cashier.createdAt)} · max ${cashier.maxDiscountPercent}% discount`}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Details and permissions" icon={SlidersHorizontal} />
          <CardBody>
            <EditCashierForm cashier={cashier} />
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Reset password"
              icon={KeyRound}
              description="For when the cashier forgot it."
            />
            <CardBody>
              <ResetPasswordForm cashierId={cashier.id} />
            </CardBody>
          </Card>

          <Card className="border-rose-200 bg-rose-50/30">
            <CardHeader title="Danger zone" icon={ShieldAlert} />
            <CardBody className="space-y-3">
              <p className="text-sm text-slate-600">
                Their past sales are kept. To block access temporarily, switch off
                &ldquo;Active&rdquo; instead.
              </p>
              <ConfirmActionForm
                action={deleteCashierAction}
                fields={{ cashierId: cashier.id }}
                label="Delete cashier…"
                title={`Delete ${cashier.fullName}'s account?`}
                warning="They can no longer sign in. Their past sales are kept, without a cashier name."
                confirmLabel="Delete account"
              />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
