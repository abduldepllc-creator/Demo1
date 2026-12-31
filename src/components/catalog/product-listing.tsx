import { redirect } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { PRODUCTS_PER_PAGE } from "@/config/site";
import { getProducts } from "@/lib/data/catalog";
import { catalogHref, toProductQuery, type CatalogParams } from "@/lib/catalog-params";
import type { Category } from "@/types";
import { CatalogToolbar, FilterSidebar } from "./filters";
import { Pagination } from "./pagination";

/** Filters, products and page numbers. Used by categories, search and "all products". */
export async function ProductListing({
  basePath,
  params,
  category,
  categories,
}: {
  basePath: string;
  params: CatalogParams;
  category?: string;
  /** Categories offered in the filter column. */
  categories: Category[];
}) {
  const { items, total } = await getProducts(toProductQuery(params, category));
  const pageCount = Math.ceil(total / PRODUCTS_PER_PAGE);
  if (items.length === 0 && total > 0) redirect(catalogHref(basePath, params, { page: pageCount }));

  const filters = {
    basePath,
    params,
    total,
    categories: categories
      .filter((c) => c.productCount > 0)
      .map(({ name, slug, productCount }) => ({ name, slug, productCount })),
  };
  return (
    <div className="grid gap-x-10 lg:grid-cols-[15rem_1fr]">
      <aside
        aria-label="Filters"
        className="sticky top-44 hidden max-h-[calc(100dvh-12rem)] self-start overflow-y-auto pr-1 lg:block"
      >
        <FilterSidebar {...filters} />
      </aside>
      <div>
        <CatalogToolbar {...filters} />
        {items.length > 0 ? (
          <>
            <h2 className="sr-only">Products</h2>
            <ProductGrid products={items} eagerCount={4} />
          </>
        ) : (
          <EmptyState
            title="No products match"
            text={
              params.q
                ? "Check the spelling or try a more general word."
                : "Remove a filter to see more products."
            }
          />
        )}
        <Pagination basePath={basePath} params={params} pageCount={pageCount} />
      </div>
    </div>
  );
}

export function ProductListingSkeleton() {
  return (
    <div className="grid gap-x-10 lg:grid-cols-[15rem_1fr]">
      <div className="skeleton hidden h-96 lg:block" />
      <div>
        <div className="skeleton mb-6 h-11" />
        <ProductGridSkeleton count={10} />
      </div>
    </div>
  );
}
