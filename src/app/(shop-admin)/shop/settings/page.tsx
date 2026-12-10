import { CreditCard, ReceiptText, Store } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { SettingsForm } from "@/components/shop-admin/forms";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import { formatBillingDate, formatMoney } from "@/lib/utils/format";
import { getPlanUsage, getShop } from "@/services/shop";

export const metadata: Metadata = { title: "Settings · Multi-Tenant POS" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Shop"
        title="Settings"
        description="Your shop's details, tax and receipt."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Settings />
      </Suspense>
    </>
  );
}

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  const pct = max ? Math.min((used / max) * 100, 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-slate-500">{label}</span>
        <span className="font-medium text-slate-900 tabular-nums">
          {max === null ? `${used} · unlimited` : `${used} of ${max}`}
        </span>
      </div>
      {max !== null ? (
        <div className="mt-1.5 h-1.5 rounded-full bg-slate-100" aria-hidden>
          <div
            className={cn("h-1.5 rounded-full", pct >= 90 ? "bg-amber-500" : "bg-brand-500")}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

async function Settings() {
  const user = await requireShopRole(["shop_admin"]);
  const [shop, usage] = await Promise.all([getShop(user.shop.id), getPlanUsage(user.shop.id)]);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader
          title="Shop profile"
          icon={Store}
          description="Shown on receipts and to your staff"
        />
        <CardBody className="py-6">
          <SettingsForm
            shop={{
              name: shop.name,
              email: shop.email,
              phone: shop.phone,
              address: shop.address,
              taxRate: shop.tax_rate,
              receiptFooter: shop.receipt_footer,
              allowNegativeStock: shop.allow_negative_stock,
              receiptPrefix: shop.receipt_prefix,
            }}
          />
        </CardBody>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Your plan" icon={CreditCard} description="Managed by the platform" />
          <CardBody className="space-y-4">
            <p className="text-2xl font-semibold text-slate-900">{usage.planName ?? "—"}</p>
            <Usage label="Cashiers" used={usage.cashierCount} max={usage.maxCashiers} />
            <Usage label="Products" used={usage.productCount} max={usage.maxProducts} />
            <dl className="space-y-1.5 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Shop address</dt>
                <dd className="text-slate-900">{shop.slug}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Customer since</dt>
                <dd className="text-slate-900">{formatBillingDate(shop.created_at)}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Receipt preview" icon={ReceiptText} description="Saved settings" />
          <CardBody>
            <div className="mx-auto max-w-65 rounded-md border border-dashed border-slate-300 bg-white p-4 font-mono text-[11px] leading-snug text-slate-800">
              <p className="text-center text-xs font-bold">{shop.name}</p>
              {shop.address ? <p className="text-center">{shop.address}</p> : null}
              {shop.phone ? <p className="text-center">{shop.phone}</p> : null}
              <div className="my-2 border-t border-dashed border-slate-300" />
              <p className="flex justify-between">
                <span>Receipt</span>
                <span>{shop.receipt_prefix}-000123</span>
              </p>
              <p className="flex justify-between">
                <span>1 × Sample item</span>
                <span>{formatMoney(10)}</span>
              </p>
              <p className="flex justify-between">
                <span>Tax ({shop.tax_rate}%)</span>
                <span>{formatMoney(10 * (shop.tax_rate / 100))}</span>
              </p>
              <div className="my-2 border-t border-dashed border-slate-300" />
              <p className="text-center">{shop.receipt_footer || "Thank you!"}</p>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
