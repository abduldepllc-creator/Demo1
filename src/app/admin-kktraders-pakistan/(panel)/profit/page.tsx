import type { Metadata } from "next";
import { Download, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CostInput } from "@/components/admin/cost-input";
import { ListTabs } from "@/components/admin/list-tools";
import { SalesChart } from "@/components/admin/sales-chart";
import { Nothing, PageFrame, Panel, Thumb } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { param, type RawParams } from "@/lib/admin-utils";
import { getProfit } from "@/lib/data/admin";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Profit" };

const ranges = [
  { value: "7", label: "7 days" },
  { value: "", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
];

const signed = (amount: number) => (amount < 0 ? `- ${formatPrice(-amount)}` : formatPrice(amount));
const share = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "None");

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const range = ranges.find((r) => r.value && r.value === param(raw, "days"))?.value;
  const delivered = param(raw, "count") === "delivered";
  const data = await getProfit(range ? Number(range) : 30, delivered);
  const net = data.sales - data.discounts;
  const sums = [
    { label: "Products sold", value: data.sales },
    { label: "Discount codes", value: 0 - data.discounts },
    { label: "What the products cost you", value: 0 - data.cost },
    { label: "Delivery fees minus courier", value: data.delivery },
  ];
  return (
    <div className="space-y-6">
      <div className="-mx-3 -mt-3 flex flex-wrap items-center justify-between gap-x-6">
        <ListTabs name="days" tabs={ranges} />
        <ListTabs
          name="count"
          tabs={[
            { value: "", label: "All orders" },
            { value: "delivered", label: "Only delivered" },
          ]}
        />
      </div>
      {data.unknownPieces > 0 && (
        <p className="flex items-start gap-3 rounded-2xl bg-gold-400/25 px-5 py-4 text-[#5a3f00]">
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            <strong>
              {data.unknownPieces} sold {data.unknownPieces === 1 ? "piece has" : "pieces have"} no cost price.
            </strong>{" "}
            {data.unknownPieces === 1 ? "It is" : "They are"} worth {formatPrice(data.unknownSales)} and{" "}
            {data.unknownPieces === 1 ? "is" : "are"} not in the numbers below. Add the cost prices at the
            bottom of this page.
          </span>
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_2fr]">
        <Panel className="animate-rise p-5">
          <p className="font-medium text-muted">{data.profit < 0 ? "Loss" : "Profit"}</p>
          <p
            className={`mt-1 font-display text-4xl font-semibold ${data.profit < 0 ? "text-danger" : "text-success"}`}
          >
            {formatPrice(Math.abs(data.profit))}
          </p>
          <p className="mt-1 text-sm text-muted">
            {net > 0 && data.profit > 0 && `${Math.round((data.profit / net) * 100)}% of your sales. `}
            The period before: {signed(data.previousProfit)}
          </p>
          <dl className="mt-5 space-y-2 border-t border-line pt-4">
            {sums.map((sum) => (
              <div key={sum.label} className="flex justify-between gap-4">
                <dt className="text-muted">{sum.label}</dt>
                <dd className="font-medium whitespace-nowrap tabular-nums">{signed(sum.value)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted">
            Rent, wages, packing and advertising are not included. Enter what the courier charged in each
            order.
          </p>
        </Panel>
        <Panel title="Profit per day (Rs.)">
          <SalesChart key={data.daily.length} days={data.daily} label="Profit" />
        </Panel>
      </div>
      <Panel title="Profit by product">
        {data.products.length === 0 ? (
          <Nothing>No sales with a known cost price in this period.</Nothing>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Sold</th>
                <th>Sales</th>
                <th>Cost</th>
                <th>Profit</th>
                <th>Margin</th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((product) => (
                <tr key={product.id ?? product.name}>
                  <td>
                    <span className="flex items-center gap-3 font-semibold">
                      <Thumb src={product.image} />
                      {product.id ? (
                        <Link href={`${ADMIN_PATH}/products/${product.id}`} className="hover:text-navy-700">
                          {product.name}
                        </Link>
                      ) : (
                        product.name
                      )}
                    </span>
                  </td>
                  <td data-label="Sold" className="tabular-nums">
                    {product.quantity}
                  </td>
                  <td data-label="Sales" className="tabular-nums">
                    {formatPrice(product.sales)}
                  </td>
                  <td data-label="Cost" className="tabular-nums">
                    {formatPrice(product.cost)}
                  </td>
                  <td
                    data-label="Profit"
                    className={`font-semibold tabular-nums ${product.profit < 0 ? "text-danger" : "text-success"}`}
                  >
                    {signed(product.profit)}
                  </td>
                  <td data-label="Margin" className="tabular-nums">
                    {share(product.profit, product.sales)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      {data.missing.total > 0 && (
        <Panel title={`No cost price yet (${data.missing.total})`}>
          <p className="px-5 text-muted">
            Enter what you pay for one piece. Earlier sales of the product get this cost too. Customers never see
            it.
          </p>
          <table className="data-table mt-2">
            <thead>
              <tr>
                <th>Product</th>
                <th>Sold without a cost</th>
                <th>Price</th>
                <th>Cost price</th>
              </tr>
            </thead>
            <tbody>
              {data.missing.items.map((product) => (
                <tr key={product.id}>
                  <td>
                    <Link
                      href={`${ADMIN_PATH}/products/${product.id}`}
                      className="flex items-center gap-3 font-semibold hover:text-navy-700"
                    >
                      <Thumb src={product.image} />
                      {product.name}
                    </Link>
                  </td>
                  <td data-label="Sold without a cost" className="tabular-nums">
                    {product.sold}
                  </td>
                  <td data-label="Price" className="tabular-nums">
                    {formatPrice(product.price)}
                  </td>
                  <td data-label="Cost price">
                    <CostInput id={product.id} name={product.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.missing.total > data.missing.items.length && (
            <p className="px-5 py-4 text-sm text-muted">
              The next products appear here when these are done.
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}

async function DownloadLink({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const query = new URLSearchParams({ type: "profit", days: param(raw, "days") ?? "30" });
  if (param(raw, "count")) query.set("count", param(raw, "count")!);
  return (
    <a href={`/api/admin/export?${query}`} download className="btn btn-outline">
      <Download aria-hidden className="size-4" />
      Download for Excel
    </a>
  );
}

export default function ProfitPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Profit"
      text="What is left after you paid for the products and the courier. Cancelled orders are not sales."
      actions={
        <Suspense>
          <DownloadLink searchParams={searchParams} />
        </Suspense>
      }
    >
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
