import type { Metadata } from "next";
import { Download, MessageCircle } from "lucide-react";
import Link from "next/link";
import { ListSearch } from "@/components/admin/list-tools";
import { AdminPagination, Nothing, PageFrame, Panel } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { formatDateTime, pageParam, param, whatsappNumber, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, getCustomers } from "@/lib/data/admin";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Customers" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [q, page] = [param(raw, "q"), pageParam(raw)];
  const { items, total } = await getCustomers({ search: q, page });
  return (
    <Panel>
      <div className="p-4">
        <ListSearch label="Search name, phone, email or city" />
      </div>
      {items.length === 0 ? (
        <Nothing>{q ? "Nobody found." : "Customers appear here after their first order."}</Nothing>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Phone</th>
              <th>City</th>
              <th>Orders</th>
              <th>Spent</th>
              <th>Last order</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((customer) => (
              <tr key={customer.phone}>
                <td>
                  <span>
                    <span className="block font-semibold">{customer.name}</span>
                    {customer.email && <span className="text-sm break-all text-muted">{customer.email}</span>}
                  </span>
                </td>
                <td data-label="Phone">{customer.phone}</td>
                <td data-label="City">{customer.city}</td>
                <td data-label="Orders">
                  <Link
                    href={`${ADMIN_PATH}/orders?q=${encodeURIComponent(customer.phone)}`}
                    className="link"
                  >
                    {customer.orders}
                  </Link>
                </td>
                <td data-label="Spent" className="font-semibold tabular-nums">
                  {formatPrice(customer.spent)}
                </td>
                <td data-label="Last order">{formatDateTime(customer.last_order)}</td>
                <td>
                  <a
                    href={`https://wa.me/${whatsappNumber(customer.phone)}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`WhatsApp ${customer.name}`}
                    className="icon-btn text-success"
                  >
                    <MessageCircle aria-hidden className="size-5" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/customers`}
        params={{ q }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function CustomersPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Customers"
      text="Everyone who has ordered, by phone number."
      actions={
        <a href="/api/admin/export?type=customers" download className="btn btn-outline">
          <Download aria-hidden className="size-4" />
          Download for Excel
        </a>
      }
    >
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
