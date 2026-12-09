import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { CustomerForm } from "@/components/shop-admin/forms";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { formatMoney } from "@/lib/utils/format";
import { getShop, listCustomers } from "@/services/shop";

export const metadata: Metadata = { title: "Customers · Multi-Tenant POS" };

export default function CustomersPage({ searchParams }: PageProps<"/shop/customers">) {
  return (
    <>
      <PageHeader title="Customers" description="Regular customers, with what they have spent." />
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
  const [shop, customers] = await Promise.all([
    getShop(user.shop.id),
    listCustomers(user.shop.id, q),
  ]);

  return (
    <div className="space-y-6">
      {params.deleted ? (
        <Alert tone="info">Customer deleted. Their past sales are kept.</Alert>
      ) : null}

      <form className="flex items-end gap-3" action="/shop/customers">
        <div className="w-72">
          <label htmlFor="q" className="mb-1.5 block text-sm font-medium text-slate-700">
            Search
          </label>
          <Input id="q" name="q" defaultValue={q} placeholder="Name, phone or email" />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Name</TH>
              <TH>Phone</TH>
              <TH>Email</TH>
              <TH className="text-right">Purchases</TH>
              <TH className="text-right">Total spent</TH>
            </tr>
          </THead>
          <TBody>
            {customers.length === 0 ? (
              <EmptyRow colSpan={5}>No customers found.</EmptyRow>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <TD>
                    <Link
                      href={`/shop/customers/${c.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {c.name}
                    </Link>
                  </TD>
                  <TD>{c.phone ?? "—"}</TD>
                  <TD>{c.email ?? "—"}</TD>
                  <TD className="text-right">{c.salesCount}</TD>
                  <TD className="text-right font-medium">
                    {formatMoney(c.totalSpent, shop.currency)}
                  </TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>

      <Card className="max-w-3xl">
        <CardHeader title="Add a customer" />
        <CardBody>
          <CustomerForm />
        </CardBody>
      </Card>
    </div>
  );
}
