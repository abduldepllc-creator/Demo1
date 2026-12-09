import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { SettingsForm } from "@/components/shop-admin/forms";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { formatBillingDate } from "@/lib/utils/format";
import { getPlanUsage, getShop } from "@/services/shop";

export const metadata: Metadata = { title: "Settings · Multi-Tenant POS" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Your shop's details, tax and receipt." />
      <Suspense fallback={<PageSkeleton />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const user = await requireShopRole(["shop_admin"]);
  const [shop, usage] = await Promise.all([getShop(user.shop.id), getPlanUsage(user.shop.id)]);

  return (
    <div className="grid max-w-5xl gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardBody className="py-6">
          <SettingsForm
            shop={{
              name: shop.name,
              email: shop.email,
              phone: shop.phone,
              address: shop.address,
              currency: shop.currency,
              taxRate: shop.tax_rate,
              receiptFooter: shop.receipt_footer,
              allowNegativeStock: shop.allow_negative_stock,
              receiptPrefix: shop.receipt_prefix,
            }}
          />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Your plan" description="Managed by the platform" />
        <CardBody>
          <dl className="space-y-2 text-sm">
            {[
              ["Plan", usage.planName ?? "—"],
              [
                "Cashiers",
                usage.maxCashiers === null
                  ? `${usage.cashierCount} (unlimited)`
                  : `${usage.cashierCount} of ${usage.maxCashiers}`,
              ],
              [
                "Products",
                usage.maxProducts === null
                  ? `${usage.productCount} (unlimited)`
                  : `${usage.productCount} of ${usage.maxProducts}`,
              ],
              ["Shop address", shop.slug],
              ["Customer since", formatBillingDate(shop.created_at)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </CardBody>
      </Card>
    </div>
  );
}
