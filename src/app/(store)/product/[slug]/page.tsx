import { Banknote, RefreshCw, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductSection } from "@/components/home/product-section";
import { ProductGallery } from "@/components/product/product-gallery";
import { PurchasePanel } from "@/components/product/purchase-panel";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { JsonLd } from "@/components/ui/json-ld";
import { site } from "@/config/site";
import {
  getCategoryContext,
  getProduct,
  getProducts,
  getProductSlugs,
  getStoreSettings,
} from "@/lib/data/catalog";
import { formatPrice } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

/** Built ahead of time. The rest are built on their first visit and then kept. */
const PREBUILT_PRODUCTS = 200;

export async function generateStaticParams() {
  const products = await getProductSlugs(PREBUILT_PRODUCTS);
  return products.length > 0 ? products.map(({ slug }) => ({ slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found", robots: { index: false } };
  const description =
    product.shortDescription ?? `Buy ${product.name} online for ${formatPrice(product.price)}.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: `/product/${slug}` },
    openGraph: {
      title: product.name,
      description,
      ...(product.images[0] && { images: [product.images[0].url] }),
    },
  };
}

async function ProductContent({ params }: Props) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const [context, related, settings] = await Promise.all([
    getCategoryContext(product.category.slug),
    getProducts({ category: product.category.slug, exclude: slug, inStock: true, limit: 4 }),
    getStoreSettings(),
  ]);
  const url = `${site.url}/product/${slug}`;
  const specs = Object.entries(product.specs);
  const prices = product.variants.map((variant) => variant.price);

  return (
    <>
      <div className="container-page">
        <Breadcrumbs
          items={[
            ...(context ? [...context.ancestors, context.category] : []).map((category) => ({
              label: category.name,
              href: `/category/${category.slug}`,
            })),
            { label: product.name },
          ]}
        />
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
          <ProductGallery images={product.images} name={product.name} />
          <div>
            <h1 className="text-3xl leading-tight font-semibold sm:text-4xl">{product.name}</h1>
            {product.shortDescription && <p className="mt-3 mb-5 text-lg text-muted">{product.shortDescription}</p>}
            <PurchasePanel product={product} whatsapp={settings.whatsapp} productUrl={url} />
            <ul className="mt-8 space-y-3 border-t border-line pt-6">
              <li className="flex gap-3">
                <Truck aria-hidden className="size-6 shrink-0 text-orange-500" />
                <span>
                  {formatPrice(settings.shippingFee)} delivery
                  {settings.freeShippingThreshold !== null &&
                    `, free from ${formatPrice(settings.freeShippingThreshold)}`}
                </span>
              </li>
              <li className="flex gap-3">
                <Banknote aria-hidden className="size-6 shrink-0 text-orange-500" />
                Pay cash on delivery
              </li>
              <li className="flex gap-3">
                <RefreshCw aria-hidden className="size-6 shrink-0 text-orange-500" />
                <span>
                  7-day exchange.{" "}
                  <Link href="/info/returns" className="link">
                    How it works
                  </Link>
                </span>
              </li>
            </ul>
          </div>
        </div>
        {(product.description || specs.length > 0) && (
          <div className="mt-14 grid gap-10 border-t border-line pt-10 lg:grid-cols-2 lg:gap-14">
            {product.description && (
              <section>
                <h2 className="text-2xl font-semibold">Description</h2>
                <p className="mt-3 max-w-prose leading-relaxed whitespace-pre-line">{product.description}</p>
              </section>
            )}
            {specs.length > 0 && (
              <section>
                <h2 className="text-2xl font-semibold">Specifications</h2>
                <dl className="mt-3 divide-y divide-line">
                  {specs.map(([name, value]) => (
                    <div key={name} className="grid grid-cols-[10rem_1fr] gap-4 py-2.5">
                      <dt className="text-muted">{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>
        )}
      </div>
      <ProductSection
        title="You may also like"
        href={`/category/${product.category.slug}`}
        linkLabel={`More in ${product.category.name}`}
        products={related.items}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.shortDescription ?? product.description ?? undefined,
          image: product.images.map((image) => new URL(image.url, site.url).href),
          offers: {
            "@type": "AggregateOffer",
            url,
            priceCurrency: "PKR",
            lowPrice: Math.min(product.price, ...prices),
            highPrice: Math.max(product.price, ...prices),
            offerCount: product.variants.length,
            availability: `https://schema.org/${product.inStock ? "InStock" : "OutOfStock"}`,
          },
        }}
      />
    </>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-page grid gap-8 pt-14 lg:grid-cols-2 lg:gap-14" role="status" aria-label="Loading product">
      <div className="skeleton aspect-square rounded-2xl" />
      <div className="space-y-4">
        <div className="skeleton h-10 w-4/5" />
        <div className="skeleton h-6 w-full" />
        <div className="skeleton h-9 w-40" />
        <div className="skeleton h-12 w-full" />
      </div>
    </div>
  );
}

export default function ProductPage(props: Props) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent {...props} />
    </Suspense>
  );
}
