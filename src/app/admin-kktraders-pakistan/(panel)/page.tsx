import type { Metadata } from "next";
import { ArrowDownRight, ArrowUpRight, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { ListTabs } from "@/components/admin/list-tools";
import { SalesChart } from "@/components/admin/sales-chart";
import { Nothing, PageFrame, Panel, StatusBadge, Thumb } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/ui/whatsapp";
import { ADMIN_PATH, orderStatuses } from "@/config/admin";
import { formatDateTime, param, type RawParams } from "@/lib/admin-utils";
import { hasWeakPassword } from "@/lib/auth";
import { getDashboard, getSettings } from "@/lib/data/admin";
import { formatOptions, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const ranges = [
  { value: "7", label: "7 days" },
  { value: "", label: "30 days" },
  { value: "90", label: "90 days" },
];

function Skeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="skeleton h-32" />
        ))}
      </div>
      <div className="skeleton h-96" />
    </div>
  );
}

function Change({ now, before }: { now: number; before: number }) {
  if (before === 0) return <span className="text-muted">Nothing to compare with yet</span>;
  const percent = Math.round((now / before - 1) * 100);
  const Icon = percent >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="flex items-center gap-1 text-muted">
      <Icon aria-hidden className={`size-4 ${percent >= 0 ? "text-success" : "text-danger"}`} />
      <span>
        {Math.abs(percent)}% {percent >= 0 ? "more" : "less"} than the period before
      </span>
    </span>
  );
}

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const range = param(await searchParams, "days");
  const [data, settings] = await Promise.all([
    getDashboard(range === "7" ? 7 : range === "90" ? 90 : 30),
    getSettings(),
  ]);
  const tiles = [
    {
      label: "Sales",
      value: formatPrice(data.revenue),
      note: <Change now={data.revenue} before={data.previousRevenue} />,
    },
    { label: "Orders", value: data.orders, note: <Change now={data.orders} before={data.previousOrders} /> },
    { label: "Average order", value: formatPrice(data.average), note: "Without cancelled orders" },
    { label: "Customers", value: data.customers, note: "Who ordered in this period" },
  ];
  const allOrders = Object.values(data.statuses).reduce((sum, n) => sum + n, 0);
  return (
    <div className="space-y-6">
      {hasWeakPassword && (
        <p className="flex items-start gap-3 rounded-2xl bg-gold-400/25 px-5 py-4 text-[#5a3f00]">
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            <strong>The admin password is a test password.</strong> Set a longer ADMIN_PASSWORD in .env.local
            before the website goes online. Until then, the online admin panel stays locked.
          </span>
        </p>
      )}
      {!settings.whatsapp && (
        <p className="flex items-start gap-3 rounded-2xl bg-whatsapp/15 px-5 py-4 text-[#0b4a24]">
          <WhatsAppIcon className="mt-0.5 size-5 shrink-0" />
          <span>
            <strong>Customers cannot order on WhatsApp yet.</strong> Add your WhatsApp number in{" "}
            <Link href={`${ADMIN_PATH}/settings`} className="font-semibold underline">
              Settings
            </Link>{" "}
            and the buttons appear on the website by themselves.
          </span>
        </p>
      )}
      <div className="-mx-3 -mt-3">
        <ListTabs name="days" tabs={ranges} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile, index) => (
          <Panel key={tile.label} className="animate-rise p-5">
            <p className="font-medium text-muted">{tile.label}</p>
            <p className={`mt-1 font-display text-3xl font-semibold ${index === 0 ? "text-navy-700" : ""}`}>
              {tile.value}
            </p>
            <div className="mt-2 text-sm text-muted">{tile.note}</div>
          </Panel>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Panel title="Sales per day (Rs.)">
          <SalesChart key={data.daily.length} days={data.daily} />
        </Panel>
        <Panel title="All orders by status">
          <ul className="space-y-1 p-3">
            {orderStatuses.map(({ value, label }) => {
              const count = data.statuses[value] ?? 0;
              return (
                <li key={value}>
                  <Link
                    href={`${ADMIN_PATH}/orders?status=${value}`}
                    className="block rounded-lg px-3 py-2.5 hover:bg-surface"
                  >
                    <span className="flex justify-between font-medium">
                      {label}
                      <span className="tabular-nums">{count}</span>
                    </span>
                    <span className="mt-1.5 block h-2 rounded-full bg-surface">
                      <span
                        className="block h-full rounded-full bg-navy-700 transition-[width] duration-500"
                        style={{ width: `${allOrders ? (count / allOrders) * 100 : 0}%` }}
                      />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Panel
          title="Latest orders"
          action={
            <Link href={`${ADMIN_PATH}/orders`} className="link">
              All orders
            </Link>
          }
        >
          {data.recentOrders.length === 0 ? (
            <Nothing>No orders yet. They appear here by themselves.</Nothing>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`${ADMIN_PATH}/orders/${order.id}`} className="link">
                        {order.order_number}
                      </Link>
                      <span className="ml-3 text-sm text-muted md:ml-0 md:block">
                        {formatDateTime(order.created_at)}
                      </span>
                    </td>
                    <td data-label="Customer">
                      {order.customer_name}, {order.city}
                    </td>
                    <td data-label="Total" className="font-semibold tabular-nums">
                      {formatPrice(order.total)}
                    </td>
                    <td data-label="Status">
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <div className="space-y-6">
          <Panel title="Best sellers">
            {data.topProducts.length === 0 ? (
              <Nothing>No sales in this period.</Nothing>
            ) : (
              <ol className="p-3">
                {data.topProducts.map((product) => (
                  <li key={product.name} className="flex items-center gap-3 px-2 py-2">
                    <Thumb src={product.image} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{product.name}</span>
                      <span className="text-sm text-muted">
                        {product.quantity} sold, {formatPrice(product.revenue)}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel
            title="Low stock"
            action={
              <Link href={`${ADMIN_PATH}/inventory?low=1`} className="link">
                Restock
              </Link>
            }
          >
            {data.lowStock.length === 0 ? (
              <Nothing>Everything is well stocked.</Nothing>
            ) : (
              <ul className="p-3">
                {data.lowStock.map((item, index) => (
                  <li key={index} className="flex items-center justify-between gap-3 px-2 py-2">
                    <Link href={`${ADMIN_PATH}/products/${item.id}`} className="min-w-0 hover:text-navy-700">
                      <span className="block truncate font-medium">{item.name}</span>
                      <span className="block truncate text-sm text-muted">{formatOptions(item.options)}</span>
                    </Link>
                    <span
                      className={`shrink-0 font-semibold ${item.stock === 0 ? "text-danger" : "text-orange-700"}`}
                    >
                      {item.stock === 0 ? "Sold out" : `${item.stock} left`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Dashboard"
      fallback={<Skeleton />}
      actions={
        <Link href={`${ADMIN_PATH}/products/new`} className="btn btn-primary">
          <Plus aria-hidden className="size-5" />
          Add product
        </Link>
      }
    >
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
