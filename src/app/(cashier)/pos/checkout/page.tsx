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
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-slate-600">
          <span className="font-medium text-slate-900">{context.shop.name}</span>
          {context.shift ? ` · shift open since ${formatDateTime(context.shift.opened_at)}` : ""}
        </p>
        {context.shift ? (
          <Link href="/pos/shift" className="text-slate-600 hover:underline">
            Close shift
          </Link>
        ) : null}
      </div>

      {needsShift ? (
        <Card className="max-w-md border-amber-200">
          <CardHeader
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
        products={products}
        categories={categories}
        customers={customers}
        currency={context.shop.currency}
        maxDiscountPercent={context.maxDiscountPercent}
        allowNegativeStock={context.shop.allowNegativeStock}
        canSell={!needsShift}
      />
    </div>
  );
}
