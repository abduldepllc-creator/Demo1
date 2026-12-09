import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ActivityTable } from "@/components/super-admin/activity-table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { selectClass } from "@/components/ui/field";
import { requireRole } from "@/lib/auth/dal";
import { listActivity, listShopStats } from "@/services/platform";

export const metadata: Metadata = { title: "Activity · Multi-Tenant POS" };

const PAGE_SIZE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <>
      <PageHeader
        title="Activity"
        description="Audit log of important actions across the platform, newest first."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Activity({ searchParams }: Pick<PageProps<"/admin/activity">, "searchParams">) {
  await requireRole(["super_admin"]);
  const params = await searchParams;

  const shopParam =
    typeof params.shop === "string" && UUID.test(params.shop) ? params.shop : undefined;
  const requestedPage = Number(typeof params.page === "string" ? params.page : "1");
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const [result, shops] = await Promise.all([
    listActivity({ shopId: shopParam, page, pageSize: PAGE_SIZE }),
    listShopStats(),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));

  const pageHref = (p: number) => {
    const query = new URLSearchParams();
    if (shopParam) query.set("shop", shopParam);
    if (p > 1) query.set("page", String(p));
    const qs = query.toString();
    return `/admin/activity${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-4">
      {/* Plain GET form: works without JavaScript and keeps the filter in the URL. */}
      <form className="flex flex-wrap items-end gap-3" action="/admin/activity">
        <div className="w-64">
          <label htmlFor="shop" className="mb-1.5 block text-sm font-medium text-slate-700">
            Shop
          </label>
          <select id="shop" name="shop" defaultValue={shopParam ?? ""} className={selectClass}>
            <option value="">All shops and platform events</option>
            {shops.map((s) => (
              <option key={s.shopId} value={s.shopId}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        {shopParam ? (
          <Link
            href="/admin/activity"
            className="h-10 content-center text-sm text-slate-600 hover:underline"
          >
            Clear
          </Link>
        ) : null}
      </form>

      <Card>
        <ActivityTable entries={result.entries} />
      </Card>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <p>
          {result.total} entr{result.total === 1 ? "y" : "ies"} · page {Math.min(page, totalPages)}{" "}
          of {totalPages}
        </p>
        <div className="flex gap-2">
          {page > 1 ? (
            <Link
              href={pageHref(page - 1)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
            >
              Previous
            </Link>
          ) : null}
          {page < totalPages ? (
            <Link
              href={pageHref(page + 1)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
            >
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
