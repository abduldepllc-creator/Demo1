import { ChevronRight, Search, UserPlus, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CustomerForm } from "@/components/shop-admin/forms";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireShopRole } from "@/lib/auth/dal";
import { formatMoney } from "@/lib/utils/format";
import { listCustomers } from "@/services/shop";

export const metadata: Metadata = { title: "Customers · Multi-Tenant POS" };

export default function CustomersPage({ searchParams }: PageProps<"/shop/customers">) {
  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Customers"
        description="Regular customers, with what they have spent."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Customers({ searchParams }: Pick<PageProps<"/shop/customers">, "searchParams">) {
  const user = await requireShopRole(["shop_admin"]);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const customers = await listCustomers(user.shop.id, q);

  return (
    <div className="space-y-6">
      {params.deleted ? (
        <Alert tone="success">Customer deleted. Their past sales are kept.</Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form
            action="/shop/customers"
            role="search"
            className="border-b border-slate-100 px-4 py-3"
          >
            <div className="relative sm:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Search name, phone or email…"
                aria-label="Search customers"
                className="pl-9"
              />
            </div>
          </form>
          {customers.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span className="rounded-full bg-slate-100 p-3 text-slate-400">
                <UserRound className="size-5" aria-hidden />
              </span>
              <p className="text-sm text-slate-500">
                {q ? "No customers match your search." : "No customers yet."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {customers.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/shop/customers/${c.id}`}
                    className="group flex items-center gap-3 px-5 py-3 hover:bg-slate-50"
                  >
                    <Avatar name={c.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="group-hover:text-brand-700 truncate text-sm font-medium text-slate-900">
                        {c.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {[c.phone, c.email].filter(Boolean).join(" · ") || "No contact details"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-900 tabular-nums">
                        {formatMoney(c.totalSpent)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {c.salesCount} purchase{c.salesCount === 1 ? "" : "s"}
                      </p>
                    </div>
                    <ChevronRight
                      className="size-4 text-slate-300 group-hover:text-slate-500"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:self-start">
          <CardHeader title="Add a customer" icon={UserPlus} />
          <CardBody>
            <CustomerForm />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
