import Image from "next/image";
import Link from "next/link";
import { Stars } from "@/components/ui/stars";
import { discountPercent } from "@/lib/utils";
import type { ProductCardData } from "@/types";
import { Price } from "./price";
import { QuickAdd } from "./quick-add";
import { QuickViewButton } from "./quick-view-button";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({ product, eager = false }: { product: ProductCardData; eager?: boolean }) {
  const [image, hoverImage] = product.images;
  const discount = discountPercent(product.price, product.compareAtPrice);
  const sizes = "(min-width: 640px) 272px, 44vw";
  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-white text-ink transition duration-300 ease-snap hover:-translate-y-1.5 hover:border-transparent hover:shadow-[0_22px_45px_-18px_rgb(10_26_68/0.4)]">
      <div className="relative isolate aspect-square overflow-hidden bg-surface">
        {/* The K's arm slides in behind the product. */}
        <div
          aria-hidden
          className="k-arm absolute inset-0 -z-10 translate-x-full -translate-y-1/3 transition-transform duration-500 ease-snap group-hover:translate-0"
        />
        {image && (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            sizes={sizes}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : "auto"}
            className={`object-contain p-4 transition duration-500 ease-snap group-hover:scale-108 ${hoverImage ? "group-hover:opacity-0" : ""} ${product.inStock ? "" : "opacity-50"}`}
          />
        )}
        {hoverImage && (
          <Image
            src={hoverImage.url}
            alt=""
            fill
            sizes={sizes}
            // Only downloaded where there is a mouse to hover with.
            className="hidden object-contain p-4 opacity-0 transition duration-500 ease-snap group-hover:scale-108 group-hover:opacity-100 [@media(hover:hover)]:block"
          />
        )}
        {!product.inStock ? (
          <span className="absolute top-3 left-3 rounded-md bg-ink px-2 py-0.5 text-sm font-semibold text-white">
            Sold out
          </span>
        ) : (
          discount > 0 && (
            <span className="absolute top-3 left-0 bg-orange-500 py-0.5 pr-5 pl-3 text-sm font-bold text-navy-950 [clip-path:polygon(0_0,100%_0,calc(100%-0.7rem)_100%,0_100%)]">
              -{discount}%
            </span>
          )
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h3 className="line-clamp-2 font-sans leading-snug font-medium">
          {/* The link covers the whole card; the buttons sit above it. */}
          <Link
            href={`/product/${product.slug}`}
            className="after:absolute after:inset-0 after:rounded-2xl group-hover:text-navy-700 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-navy-700"
          >
            {product.name}
          </Link>
        </h3>
        {product.rating !== null && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <Stars rating={product.rating} />({product.reviewCount})
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <Price price={product.price} compareAt={product.compareAtPrice} />
          <QuickAdd product={product} />
        </div>
      </div>
      <div className="absolute top-1.5 right-1.5 z-10 flex flex-col">
        <WishlistButton slug={product.slug} name={product.name} className="hover:bg-white" />
        <QuickViewButton slug={product.slug} name={product.name} />
      </div>
    </article>
  );
}
