import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductListing, ProductListingSkeleton } from "@/components/catalog/product-listing";
import { PageHero } from "@/components/ui/page-hero";
import { getCategories, getCategoryContext } from "@/lib/data/catalog";
import { parseCatalogParams, type SearchParams } from "@/lib/catalog-params";
import type { Category } from "@/types";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
};

export async function generateStaticParams() {
  const categories = await getCategories();
  // Next.js needs at least one entry, also while the shop is still empty.
  return categories.length > 0 ? categories.map(({ slug }) => ({ slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const context = await getCategoryContext(slug);
  if (!context) return { title: "Category not found", robots: { index: false } };
  const { name, description } = context.category;
  return {
    title: name,
    description: description ?? `Shop ${name} online at K&K Traders with cash on delivery.`,
    alternates: { canonical: `/category/${slug}` },
  };
}

async function Listing({
  slug,
  subcategories,
  searchParams,
}: {
  slug: string;
  subcategories: Category[];
  searchParams: Props["searchParams"];
}) {
  return (
    <ProductListing
      basePath={`/category/${slug}`}
      category={slug}
      params={parseCatalogParams(await searchParams)}
      categories={subcategories}
    />
  );
}

async function CategoryContent({ params, searchParams }: Props) {
  const { slug } = await params;
  const context = await getCategoryContext(slug);
  if (!context) notFound();
  const { category, ancestors, children } = context;
  return (
    <>
      <PageHero
        title={category.name}
        text={category.description}
        crumbs={[
          ...ancestors.map((a) => ({ label: a.name, href: `/category/${a.slug}` })),
          { label: category.name },
        ]}
      >
        {children.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {children.map((child) => (
              <li key={child.id}>
                <Link href={`/category/${child.slug}`} className="btn btn-ghost bg-navy-900/60">
                  {child.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PageHero>
      <div className="container-page">
        <Suspense fallback={<ProductListingSkeleton />}>
          <Listing slug={slug} subcategories={children} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

export default function CategoryPage(props: Props) {
  return (
    <Suspense
      fallback={
        <div className="container-page pt-10">
          <ProductListingSkeleton />
        </div>
      }
    >
      <CategoryContent {...props} />
    </Suspense>
  );
}
