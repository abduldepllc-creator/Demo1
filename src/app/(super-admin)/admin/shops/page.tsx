import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ShopsTable } from "@/components/super-admin/shops-table";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/dal";
import { listShopStats } from "@/services/platform";

export const metadata: Metadata = { title: "Shops · Multi-Tenant POS" };

export default function ShopsPage({ searchParams }: PageProps<"/admin/shops">) {
  return (
    <>
      <PageHeader
        title="Shops"
        description="Every shop on the platform, with its plan and last-30-day figures."
        actions={
          <Link
            href="/admin/shops/new"
            className="inline-flex h-10 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            New shop
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <ShopsList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ShopsList({ searchParams }: Pick<PageProps<"/admin/shops">, "searchParams">) {
  await requireRole(["super_admin"]);
  const [{ deleted }, shops] = await Promise.all([searchParams, listShopStats()]);

  return (
    <div className="space-y-4">
      {deleted ? <Alert tone="info">The shop and all of its data were deleted.</Alert> : null}
      <Card>
        <ShopsTable shops={shops} />
      </Card>
    </div>
  );
}
