import type { Metadata } from "next";
import { CategoryFeature } from "@/components/home/category-feature";
import { CategoryTiles } from "@/components/home/category-tiles";
import { HeroSlider } from "@/components/home/hero-slider";
import { ProductSection } from "@/components/home/product-section";
import { ReviewsRail } from "@/components/home/reviews-rail";
import { SaleBand } from "@/components/home/sale-band";
import { ServiceStrip } from "@/components/home/service-strip";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { JsonLd } from "@/components/ui/json-ld";
import { site } from "@/config/site";
import {
  getBanners,
  getBestSellers,
  getCategoryTree,
  getLatestReviews,
  getProducts,
  getStoreSettings,
} from "@/lib/data/catalog";
import type { ProductCardData } from "@/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** How many main categories get their own panel with products. */
const CATEGORY_ROWS = 3;

export default async function HomePage() {
  const [categories, settings, banners, featured, sale, newest, best, reviews] = await Promise.all([
    getCategoryTree(),
    getStoreSettings(),
    getBanners(),
    getProducts({ featured: true, inStock: true, limit: 24 }),
    getProducts({ onSale: true, inStock: true, limit: 30 }),
    getProducts({ limit: 40 }),
    getBestSellers(8),
    getLatestReviews(),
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
  const onSale = take(sale.items, 8);
  const popular = take(withPhoto, 8);
  const features = rows.map(({ category, products }) => {
    const fresh = take(products, 4);
    // A small category may repeat a product rather than look empty.
    const more = products.filter((product) => !fresh.includes(product)).slice(0, 4 - fresh.length);
    return { category, products: [...fresh, ...more] };
  });
  const justIn = take(newest.items, 8);

  return (
    <>
      <HeroSlider products={hero} banners={banners} cod={settings.payments.cod !== undefined} />
      <ServiceStrip settings={settings} />
      {categories.length > 0 && (
        <section className="container-page reveal mt-14">
          <h2 className="mb-6 text-3xl font-semibold italic sm:text-4xl">Shop by category</h2>
          <CategoryTiles categories={categories} />
        </section>
      )}
      <SaleBand products={onSale} endsAt={settings.saleEndsAt} />
      {/* Real sales of the last 90 days, so it appears once the shop is running. */}
      {best.length >= 4 && (
        <ProductSection
          title="Best sellers"
          href="/products?sort=best-selling"
          linkLabel="See all best sellers"
          products={best}
        />
      )}
      <ProductSection
        title="Popular picks"
        href="/products"
        linkLabel="See all products"
        products={popular}
      />
      {features.map(({ category, products }, index) => (
        <CategoryFeature key={category.id} category={category} products={products} index={index} />
      ))}
      <ProductSection title="Just in" href="/products" linkLabel="See everything new" products={justIn} />
      <ReviewsRail reviews={reviews} />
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
