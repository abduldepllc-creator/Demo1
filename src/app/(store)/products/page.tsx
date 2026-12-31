import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductListing, ProductListingSkeleton } from "@/components/catalog/product-listing";
import { PageHero } from "@/components/ui/page-hero";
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
      <PageHero title={title} crumbs={[{ label: title }]} />
      <div className="container-page">
        <ProductListing
          basePath="/products"
          params={params}
          categories={categories.filter((category) => !category.parentId)}
        />
      </div>
    </>
  );
}

export default function ProductsPage({ searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <>
          <PageHero title="Products" crumbs={[{ label: "Products" }]} />
          <div className="container-page">
            <ProductListingSkeleton />
          </div>
        </>
      }
    >
      <Listing searchParams={searchParams} />
    </Suspense>
  );
}
