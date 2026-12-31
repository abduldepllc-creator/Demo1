import type { Metadata } from "next";
import { CategoryTiles } from "@/components/home/category-tiles";
import { HeroSlider } from "@/components/home/hero-slider";
import { ProductSection } from "@/components/home/product-section";
import { SaleBand } from "@/components/home/sale-band";
import { ServiceStrip } from "@/components/home/service-strip";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { JsonLd } from "@/components/ui/json-ld";
import { site } from "@/config/site";
import { getBanners, getCategoryTree, getProducts, getStoreSettings } from "@/lib/data/catalog";
import type { ProductCardData } from "@/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** How many main categories get their own row of products. */
const CATEGORY_ROWS = 3;

export default async function HomePage() {
  const [categories, settings, banners, featured, sale, newest] = await Promise.all([
    getCategoryTree(),
    getStoreSettings(),
    getBanners(),
    getProducts({ featured: true, inStock: true, limit: 24 }),
    getProducts({ onSale: true, inStock: true, limit: 30 }),
    getProducts({ limit: 40 }),
  ]);
  const rows = await Promise.all(
    categories.slice(0, CATEGORY_ROWS).map(async (category) => ({
      category,
      products: (await getProducts({ category: category.slug, inStock: true, limit: 12 })).items,
    })),
  );
  const withPhoto = featured.items.filter((product) => product.images.length > 0);

  // The hero, the sale, the popular picks and the new products do not repeat each other.
  const shown = new Set<string>();
  const take = (items: ProductCardData[], count: number) => {
    const picked = items.filter((product) => !shown.has(product.id)).slice(0, count);
    for (const product of picked) shown.add(product.id);
    return picked;
  };
  const hero = take(withPhoto, 3);
  const onSale = take(sale.items, 12);
  const popular = take(withPhoto, 12);
  const justIn = take(newest.items, 12);

  return (
    <>
      <HeroSlider products={hero} banners={banners} />
      <ServiceStrip settings={settings} />
      {categories.length > 0 && (
        <section className="container-page reveal mt-14">
          <h2 className="mb-6 text-3xl font-semibold italic sm:text-4xl">Shop by category</h2>
          <CategoryTiles categories={categories} />
        </section>
      )}
      <SaleBand products={onSale} />
      <ProductSection
        title="Popular picks"
        href="/products"
        linkLabel="See all products"
        products={popular}
      />
      {rows.map(({ category, products }) => (
        <ProductSection
          key={category.id}
          title={category.name}
          href={`/category/${category.slug}`}
          linkLabel={`Shop ${category.name}`}
          products={products}
        />
      ))}
      <ProductSection title="Just in" href="/products" linkLabel="See everything new" products={justIn} />
      <RecentlyViewed />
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
