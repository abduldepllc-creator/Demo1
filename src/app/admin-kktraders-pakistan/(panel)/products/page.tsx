import type { Metadata } from "next";
import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { ListSearch, ListSelect, ListTabs } from "@/components/admin/list-tools";
import { ProductFlags } from "@/components/admin/product-controls";
import { AdminPagination, Nothing, PageFrame, Panel, Thumb } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { isUuid, pageParam, param, type RawParams } from "@/lib/admin-utils";
import { ADMIN_PAGE_SIZE, getAdminProducts, listRows } from "@/lib/data/admin";
import { categoryOptions } from "@/lib/category-options";
import { formatPrice } from "@/lib/utils";
import type { CategoryRow } from "@/types/admin";

export const metadata: Metadata = { title: "Products" };

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [status, q, page] = [param(raw, "status"), param(raw, "q"), pageParam(raw)];
  const category = isUuid(param(raw, "category")) ? param(raw, "category") : undefined;
  const [{ items, total }, categories] = await Promise.all([
    getAdminProducts({ search: q, category, status, page }),
    listRows<CategoryRow>("categories", { all: true }),
  ]);
  return (
    <Panel>
      <ListTabs
        name="status"
        tabs={[
          { value: "", label: "All" },
          { value: "active", label: "Visible" },
          { value: "hidden", label: "Hidden" },
          { value: "sale", label: "On sale" },
          { value: "featured", label: "On home page" },
          { value: "low", label: "Low stock" },
          { value: "out", label: "Sold out" },
        ]}
      />
      <div className="flex flex-wrap gap-3 p-4">
        <ListSearch label="Search name or SKU" />
        <ListSelect name="category" label="All categories" options={categoryOptions(categories.items)} />
      </div>
      {items.length === 0 ? (
        <Nothing>No products match.</Nothing>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Visible, home page</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((product) => (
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
                <td data-label="Category">{product.category_name}</td>
                <td data-label="Price" className="tabular-nums">
                  <span>
                    <span className="font-semibold">{formatPrice(product.price)}</span>
                    {product.compare_at_price && (
                      <s className="ml-2 text-sm text-muted md:ml-0 md:block">
                        {formatPrice(product.compare_at_price)}
                      </s>
                    )}
                  </span>
                </td>
                <td data-label="Stock">
                  <span className={product.stock === 0 ? "font-semibold text-danger" : ""}>
                    {product.stock === 0 ? "Sold out" : product.stock}
                    {product.variants > 1 && (
                      <span className="text-sm text-muted"> in {product.variants} variants</span>
                    )}
                  </span>
                </td>
                <td data-label="Visible, home page">
                  <ProductFlags
                    id={product.id}
                    name={product.name}
                    active={product.is_active}
                    featured={product.is_featured}
                  />
                </td>
                <td>
                  <Link
                    href={`${ADMIN_PATH}/products/${product.id}`}
                    aria-label={`Edit ${product.name}`}
                    className="btn btn-outline w-full py-1.5 md:w-auto"
                  >
                    <Pencil aria-hidden className="size-4" />
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <AdminPagination
        path={`${ADMIN_PATH}/products`}
        params={{ status, q, category }}
        page={page}
        total={total}
        size={ADMIN_PAGE_SIZE}
      />
    </Panel>
  );
}

export default function ProductsPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <PageFrame
      title="Products"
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
