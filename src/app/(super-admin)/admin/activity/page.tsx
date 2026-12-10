import { ChevronLeft, ChevronRight, Filter, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ActivityTable } from "@/components/super-admin/activity-table";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { selectClass } from "@/components/ui/field";
import { requireRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import { isUuid } from "@/lib/utils/ids";
import { listActivity, listShopStats } from "@/services/platform";

export const metadata: Metadata = { title: "Activity · Multi-Tenant POS" };

const PAGE_SIZE = 25;

export default function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <>
      <PageHeader
        eyebrow="Audit log"
        title="Activity"
        description="Important actions across the platform, newest first."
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

  const shopParam = isUuid(params.shop) ? params.shop : undefined;
  const requestedPage = Number(typeof params.page === "string" ? params.page : "1");
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const [result, shops] = await Promise.all([
    listActivity({ shopId: shopParam, page, pageSize: PAGE_SIZE }),
    listShopStats(),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const shopName = shops.find((s) => s.shopId === shopParam)?.name;

  const pageHref = (p: number) => {
    const query = new URLSearchParams();
    if (shopParam) query.set("shop", shopParam);
    if (p > 1) query.set("page", String(p));
    const qs = query.toString();
    return `/admin/activity${qs ? `?${qs}` : ""}`;
  };
  const pagerClass = cn(linkButtonClass.secondary, "h-9 px-3");

  return (
    <div className="space-y-4">
      <Card>
        {/* Plain GET form: works without JavaScript and keeps the filter in the URL. */}
        <form
          action="/admin/activity"
          className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3"
        >
          <Filter className="size-4 text-slate-400" aria-hidden />
          <label htmlFor="shop" className="sr-only">
            Shop
          </label>
          <select
            id="shop"
            name="shop"
            defaultValue={shopParam ?? ""}
            className={cn(selectClass, "w-full sm:w-72")}
          >
            <option value="">All shops and platform events</option>
            {shops.map((s) => (
              <option key={s.shopId} value={s.shopId}>
                {s.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          {shopParam ? (
            <Link
              href="/admin/activity"
              className="bg-brand-50 text-brand-700 ring-brand-200 hover:bg-brand-100 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset"
            >
              {shopName ?? "Shop"} <X className="size-3" aria-label="Clear filter" />
            </Link>
          ) : null}
        </form>
        <ActivityTable entries={result.entries} />
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <p>
          {result.total} entr{result.total === 1 ? "y" : "ies"} · page {Math.min(page, totalPages)}{" "}
          of {totalPages}
        </p>
        <div className="flex gap-2">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={pagerClass}>
              <ChevronLeft className="size-4" aria-hidden /> Previous
            </Link>
          ) : null}
          {page < totalPages ? (
            <Link href={pageHref(page + 1)} className={pagerClass}>
              Next <ChevronRight className="size-4" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
