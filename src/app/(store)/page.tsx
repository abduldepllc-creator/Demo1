import type { Metadata } from "next";
import { CategoryTiles } from "@/components/home/category-tiles";
import { Hero } from "@/components/home/hero";
import { ProductSection } from "@/components/home/product-section";
import { ServiceStrip } from "@/components/home/service-strip";
import { JsonLd } from "@/components/ui/json-ld";
import { site } from "@/config/site";
import { getCategoryTree, getProducts, getStoreSettings } from "@/lib/data/catalog";
import type { ProductCardData } from "@/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** How many main categories get their own row of products. */
const CATEGORY_ROWS = 3;

export default async function HomePage() {
  const [categories, settings, featured, sale, newest] = await Promise.all([
    getCategoryTree(),
    getStoreSettings(),
    getProducts({ featured: true, inStock: true, limit: 11 }),
    getProducts({ onSale: true, inStock: true, limit: 30 }),
    getProducts({ limit: 40 }),
  ]);
  const rows = await Promise.all(
    categories.slice(0, CATEGORY_ROWS).map(async (category) => ({
      category,
      products: (await getProducts({ category: category.slug, inStock: true, limit: 30 })).items,
    })),
  );
  const withPhoto = featured.items.filter((product) => product.images.length > 0);

  // Show each product once, in the first section that wants it.
  const shown = new Set<string>();
  const take = (items: ProductCardData[], count: number) => {
    const picked = items.filter((product) => !shown.has(product.id)).slice(0, count);
    for (const product of picked) shown.add(product.id);
    return picked;
  };
  const hero = take(withPhoto, 3);
  const onSale = take(sale.items, 4);
  const popular = take(withPhoto, 4);
  const categoryRows = rows.map((row) => ({ ...row, products: take(row.products, 4) }));
  const justIn = take(newest.items, 8);

  return (
    <>
      <Hero products={hero} />
      <ServiceStrip settings={settings} />
      {categories.length > 0 && (
        <section className="container-page mt-14">
          <h2 className="mb-6 text-3xl font-semibold">Shop by category</h2>
          <CategoryTiles categories={categories} />
        </section>
      )}
      <ProductSection title="On sale now" href="/products?sale=1" linkLabel="See the full sale" products={onSale} />
      <ProductSection title="Popular picks" href="/products" linkLabel="See all products" products={popular} />
      {categoryRows.map(({ category, products }) => (
        <ProductSection
          key={category.id}
          title={category.name}
          href={`/category/${category.slug}`}
          linkLabel={`Shop ${category.name}`}
          products={products}
        />
      ))}
      <ProductSection title="Just in" href="/products" linkLabel="See everything new" products={justIn} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "OnlineStore",
          name: site.name,
          url: site.url,
          logo: `${site.url}/images/brand/logo-white-bg.webp`,
          description: site.description,
          address: { "@type": "PostalAddress", addressLocality: site.city, addressCountry: "PK" },
          ...(settings.phone && { telephone: settings.phone }),
        }}
      />
    </>
  );
}
