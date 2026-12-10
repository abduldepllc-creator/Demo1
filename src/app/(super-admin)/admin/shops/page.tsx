import { Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { ShopsTable } from "@/components/super-admin/shops-table";
import { Alert } from "@/components/ui/alert";
import { linkButtonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireRole } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import { listShopStats } from "@/services/platform";

export const metadata: Metadata = { title: "Shops · Multi-Tenant POS" };

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
] as const;

export default function ShopsPage({ searchParams }: PageProps<"/admin/shops">) {
  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="Shops"
        description="Every shop on the platform, with its plan and last-30-day figures."
        actions={
          <Link href="/admin/shops/new" className={linkButtonClass.primary}>
            <Plus className="size-4" aria-hidden /> New shop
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
  const [params, shops] = await Promise.all([searchParams, listShopStats()]);
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const status = STATUS_TABS.find((t) => t.key === params.status)?.key ?? "all";

  const searched = shops.filter(
    (s) => !q || s.name.toLowerCase().includes(q.toLowerCase()) || s.slug.includes(q.toLowerCase()),
  );
  const visible = searched.filter((s) => status === "all" || s.status === status);
  const count = (key: (typeof STATUS_TABS)[number]["key"]) =>
    key === "all" ? searched.length : searched.filter((s) => s.status === key).length;
  const tabHref = (key: string) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (key !== "all") query.set("status", key);
    const qs = query.toString();
    return `/admin/shops${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-4">
      {params.deleted ? (
        <Alert tone="success">The shop and all of its data were deleted.</Alert>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <nav aria-label="Filter by status" className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {STATUS_TABS.map((tab) => (
              <Link
                key={tab.key}
                href={tabHref(tab.key)}
                aria-current={status === tab.key ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  status === tab.key
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800",
                )}
              >
                {tab.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    status === tab.key
                      ? "bg-brand-100 text-brand-700"
                      : "bg-slate-200 text-slate-600",
                  )}
                >
                  {count(tab.key)}
                </span>
              </Link>
            ))}
          </nav>
          <form action="/admin/shops" className="relative w-full sm:w-72" role="search">
            {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search shops…"
              aria-label="Search shops"
              className="pl-9"
            />
          </form>
        </div>
        <ShopsTable
          shops={visible}
          emptyText={q || status !== "all" ? "No shops match your filters." : "No shops yet."}
        />
      </Card>
      <p className="text-xs text-slate-500">
        Showing {visible.length} of {shops.length} shops
      </p>
    </div>
  );
}
