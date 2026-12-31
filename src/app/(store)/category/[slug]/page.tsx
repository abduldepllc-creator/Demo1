import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductListing, ProductListingSkeleton } from "@/components/catalog/product-listing";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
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
      <Breadcrumbs
        items={[
          ...ancestors.map((a) => ({ label: a.name, href: `/category/${a.slug}` })),
          { label: category.name },
        ]}
      />
      <header className="mb-8">
        <h1 className="text-4xl font-semibold">{category.name}</h1>
        {category.description && <p className="mt-2 max-w-2xl text-lg text-muted">{category.description}</p>}
        {children.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2 lg:hidden">
            {children.map((child) => (
              <li key={child.id}>
                <Link href={`/category/${child.slug}`} className="btn btn-outline">
                  {child.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </header>
      <Suspense fallback={<ProductListingSkeleton />}>
        <Listing slug={slug} subcategories={children} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

export default function CategoryPage(props: Props) {
  return (
    <div className="container-page">
      <Suspense
        fallback={
          <div className="pt-16">
            <ProductListingSkeleton />
          </div>
        }
      >
        <CategoryContent {...props} />
      </Suspense>
    </div>
  );
}
