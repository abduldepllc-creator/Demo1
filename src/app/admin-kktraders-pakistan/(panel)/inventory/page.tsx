import type { Metadata } from "next";
import Link from "next/link";
import { ListSearch, ListTabs } from "@/components/admin/list-tools";
import { StockAdjuster } from "@/components/admin/product-controls";
import { AdminPagination, Nothing, PageFrame, Panel, Thumb } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { pageParam, param, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, getInventory, getSettings } from "@/lib/data/admin";
import { formatOptions } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventory" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [low, q, page] = [param(raw, "low"), param(raw, "q"), pageParam(raw)];
  const [{ items, total }, settings] = await Promise.all([
    getInventory({ search: q, low: low === "1", page }),
    getSettings(),
  ]);
  return (
    <Panel>
      <ListTabs
        name="low"
        tabs={[
          { value: "", label: "Everything" },
          { value: "1", label: `Low stock (${settings.low_stock_threshold} or less)` },
        ]}
      />
      <div className="p-4">
        <ListSearch label="Search name or SKU" />
      </div>
      {items.length === 0 ? (
        <Nothing>{low ? "Nothing is running low." : "Nothing found."}</Nothing>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Variant</th>
              <th>SKU</th>
              <th>In stock</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link
                    href={`${ADMIN_PATH}/products/${item.product_id}`}
                    className="flex items-center gap-3 font-semibold hover:text-navy-700"
                  >
                    <Thumb src={item.image} />
                    {item.name}
                  </Link>
                </td>
                <td data-label="Variant">{formatOptions(item.options) || "None"}</td>
                <td data-label="SKU">{item.sku ?? "None"}</td>
                <td
                  data-label="In stock"
                  className={`font-semibold tabular-nums ${item.stock === 0 ? "text-danger" : item.stock <= settings.low_stock_threshold ? "text-orange-700" : ""}`}
                >
                  {item.stock}
                </td>
                <td data-label="Change">
                  <StockAdjuster id={item.id} name={[item.name, ...Object.values(item.options)].join(" ")} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/inventory`}
        params={{ low, q }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function InventoryPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Inventory"
      text="Add pieces when new stock arrives. Orders take them away by themselves."
    >
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
