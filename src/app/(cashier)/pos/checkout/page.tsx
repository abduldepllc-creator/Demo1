import { Clock, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { Checkout } from "@/components/pos/checkout";
import { OpenShiftForm } from "@/components/pos/shift-forms";
import { Alert } from "@/components/ui/alert";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/utils/format";
import {
  getPosContext,
  listPosCategories,
  listPosCustomers,
  listPosProducts,
} from "@/services/pos";

export const metadata: Metadata = { title: "Checkout · Multi-Tenant POS" };

export default function CheckoutPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CheckoutScreen />
    </Suspense>
  );
}

async function CheckoutScreen() {
  // Shop Admins may also use the till (e.g. covering a shift).
  const user = await requireShopRole(["cashier", "shop_admin"]);
  const [context, products, categories, customers] = await Promise.all([
    getPosContext(user),
    listPosProducts(user),
    listPosCategories(user),
    listPosCustomers(user),
  ]);
  const needsShift = !context.shift && user.role === "cashier";

  return (
    <div className="space-y-4">
      {needsShift ? (
        <Card className="max-w-md border-amber-200">
          <CardHeader
            icon={Wallet}
            title="Open your shift"
            description="Count the cash in the drawer before your first sale."
          />
          <CardBody>
            <OpenShiftForm />
          </CardBody>
        </Card>
      ) : null}
      {!context.shift && user.role === "shop_admin" ? (
        <Alert tone="info">
          No shift is open. Sales still work, but are not linked to a cash drawer.{" "}
          <Link href="/pos/shift" className="underline">
            Open a shift
          </Link>{" "}
          to track cash.
        </Alert>
      ) : null}

      <Checkout
        header={
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex min-w-0 items-center gap-3">
              <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">
                {context.shop.name}
              </h1>
              {context.shift ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                  <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
                  Drawer open
                </span>
              ) : null}
            </div>
            {context.shift ? (
              <p className="flex items-center gap-3 text-sm text-slate-500">
                <span>shift open since {formatDateTime(context.shift.opened_at)}</span>
                <Link
                  href="/pos/shift"
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-white hover:text-slate-900"
                >
                  <Clock className="size-4" aria-hidden />
                  Close shift
                </Link>
              </p>
            ) : null}
          </div>
        }
        products={products}
        categories={categories}
        customers={customers}
        maxDiscountPercent={context.maxDiscountPercent}
        allowNegativeStock={context.shop.allowNegativeStock}
        canSell={!needsShift}
      />
    </div>
  );
}
