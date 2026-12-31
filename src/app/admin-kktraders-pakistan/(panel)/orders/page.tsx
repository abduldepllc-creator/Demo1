import type { Metadata } from "next";
import { Download, Plus } from "lucide-react";
import Link from "next/link";
import { ListSearch, ListTabs } from "@/components/admin/list-tools";
import { StatusSelect } from "@/components/admin/order-controls";
import { AdminPagination, ChannelBadge, Nothing, PageFrame, Panel, PaymentBadge } from "@/components/admin/ui";
import { ADMIN_PATH, orderStatuses } from "@/config/admin";
import { formatDateTime, pageParam, param, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, getOrders } from "@/lib/data/admin";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [status, q, page] = [param(raw, "status"), param(raw, "q"), pageParam(raw)];
  const { items, total, counts } = await getOrders({ status, search: q, page });
  return (
    <Panel>
      <ListTabs
        name="status"
        tabs={[
          { value: "", label: "All", count: Object.values(counts).reduce((sum, n) => sum + n, 0) },
          ...orderStatuses.map(({ value, label }) => ({ value, label, count: counts[value] ?? 0 })),
        ]}
      />
      <div className="p-4">
        <ListSearch label="Search number, name, phone or city" />
      </div>
      {items.length === 0 ? (
        <Nothing>
          {q || status ? "No orders match." : "No orders yet. They appear here by themselves."}
        </Nothing>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>City</th>
              <th>Pieces</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link href={`${ADMIN_PATH}/orders/${order.id}`} className="link">
                    {order.order_number}
                  </Link>
                  <span className="ml-3 text-sm text-muted md:ml-0 md:block">
                    {formatDateTime(order.created_at)}
                  </span>
                  <span className="ml-3 md:mt-1 md:ml-0 md:block">
                    <ChannelBadge channel={order.channel} />
                  </span>
                </td>
                <td data-label="Customer">
                  <span>
                    {order.customer_name}
                    <span className="block text-sm text-muted">{order.phone}</span>
                  </span>
                </td>
                <td data-label="City">{order.city}</td>
                <td data-label="Pieces" className="tabular-nums">
                  {order.items}
                </td>
                <td data-label="Total" className="font-semibold tabular-nums">
                  {formatPrice(order.total)}
                </td>
                <td data-label="Payment">
                  <PaymentBadge method={order.payment_method} status={order.payment_status} />
                </td>
                <td data-label="Status">
                  <StatusSelect id={order.id} number={order.order_number} status={order.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/orders`}
        params={{ status, q }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function OrdersPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Orders"
      text="New orders arrive here by themselves."
      actions={
        <>
          <a href="/api/admin/export?type=orders" download className="btn btn-outline">
            <Download aria-hidden className="size-4" />
            Download for Excel
          </a>
          <Link href={`${ADMIN_PATH}/orders/new`} className="btn btn-primary">
            <Plus aria-hidden className="size-5" />
            New order
          </Link>
        </>
      }
    >
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
