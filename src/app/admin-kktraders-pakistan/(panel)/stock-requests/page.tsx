import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { DeleteButton, RequestDone } from "@/components/admin/inbox-controls";
import { ListSearch } from "@/components/admin/list-tools";
import { AdminPagination, Nothing, PageFrame, Panel, Pill, Thumb } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { site } from "@/config/site";
import { formatDateTime, pageParam, param, whatsappNumber, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, getStockRequests } from "@/lib/data/admin";
import { formatOptions, whatsappLink } from "@/lib/utils";

export const metadata: Metadata = { title: "Stock requests" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [q, page] = [param(raw, "q"), pageParam(raw)];
  const { items, total } = await getStockRequests({ search: q, page });
  return (
    <Panel>
      <div className="p-4">
        <ListSearch label="Search product or phone" />
      </div>
      {items.length === 0 ? (
        <Nothing>
          {q ? "Nothing found." : "Nobody is waiting. Sold-out products show a “Notify me” button to customers."}
        </Nothing>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Phone</th>
              <th>Asked</th>
              <th>Stock</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((request) => {
              const ready = request.stock > 0;
              const message = `Assalam o Alaikum, this is ${site.name}. ${request.product_name} is back in stock: ${site.url}/product/${request.slug}`;
              return (
                <tr key={request.id} className={request.is_done ? "opacity-60" : ""}>
                  <td>
                    <Link
                      href={`${ADMIN_PATH}/products/${request.product_id}`}
                      className="flex items-center gap-3 font-semibold hover:text-navy-700"
                    >
                      <Thumb src={request.image} />
                      <span>
                        {request.product_name}
                        <span className="block text-sm font-normal text-muted">
                          {formatOptions(request.options)}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td data-label="Phone">{request.phone}</td>
                  <td data-label="Asked">{formatDateTime(request.created_at)}</td>
                  <td data-label="Stock">
                    <Pill className={ready ? "bg-success/10 text-success" : "bg-surface text-muted"}>
                      {ready ? `Back, ${request.stock} pieces` : "Still sold out"}
                    </Pill>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                      {ready && !request.is_done && (
                        <a
                          href={whatsappLink(whatsappNumber(request.phone), message)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-whatsapp"
                        >
                          <MessageCircle aria-hidden className="size-4" />
                          Tell on WhatsApp
                        </a>
                      )}
                      <RequestDone id={request.id} done={request.is_done} />
                      <DeleteButton
                        table="stock_requests"
                        id={request.id}
                        name={`the request from ${request.phone}`}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/stock-requests`}
        params={{ q }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function StockRequestsPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Stock requests"
      text="Customers who want to know when a sold-out product is back. Those you can answer now come first."
    >
      <Content searchParams={searchParams} />
    </PageFrame>
  );
}
