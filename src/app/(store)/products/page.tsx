import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductListing, ProductListingSkeleton } from "@/components/catalog/product-listing";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getCategories } from "@/lib/data/catalog";
import { parseCatalogParams, type SearchParams } from "@/lib/catalog-params";

type Props = { searchParams: Promise<SearchParams> };

export const metadata: Metadata = {
  title: "All products",
  description: "Browse everything at K&K Traders. Filter by category, price and availability.",
  alternates: { canonical: "/products" },
};

async function Listing({ searchParams }: Props) {
  const [params, categories] = [parseCatalogParams(await searchParams), await getCategories()];
  const title = params.q ? `Results for “${params.q}”` : params.sale ? "On sale" : "All products";
  return (
    <>
      <h1 className="mb-8 text-4xl font-semibold break-words">{title}</h1>
      <ProductListing
        basePath="/products"
        params={params}
        categories={categories.filter((category) => !category.parentId)}
      />
    </>
  );
}

export default function ProductsPage({ searchParams }: Props) {
  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: "All products" }]} />
      <Suspense
        fallback={
          <>
            <div className="skeleton mb-8 h-10 w-64" />
            <ProductListingSkeleton />
          </>
        }
      >
        <Listing searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
