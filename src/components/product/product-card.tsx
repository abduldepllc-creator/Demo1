import Image from "next/image";
import Link from "next/link";
import { discountPercent } from "@/lib/utils";
import type { ProductCardData } from "@/types";
import { Price } from "./price";
import { QuickAdd } from "./quick-add";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({ product, eager = false }: { product: ProductCardData; eager?: boolean }) {
  const [image, hoverImage] = product.images;
  const discount = discountPercent(product.price, product.compareAtPrice);
  const sizes = "(min-width: 1280px) 290px, (min-width: 768px) 30vw, 46vw";
  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-surface">
        {image && (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            sizes={sizes}
            loading={eager ? "eager" : "lazy"}
            className={`object-contain p-4 transition-opacity duration-300 ${hoverImage ? "group-hover:opacity-0" : ""} ${product.inStock ? "" : "opacity-50"}`}
          />
        )}
        {hoverImage && (
          <Image
            src={hoverImage.url}
            alt=""
            fill
            sizes={sizes}
            className="object-contain p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        )}
        {!product.inStock ? (
          <span className="absolute top-3 left-3 rounded-md bg-ink px-2 py-0.5 text-sm font-semibold text-white">
            Sold out
          </span>
        ) : (
          discount > 0 && (
            <span className="absolute top-3 left-3 rounded-md bg-orange-500 px-2 py-0.5 text-sm font-bold text-navy-950">
              -{discount}%
            </span>
          )
        )}
      </div>
      <div className="flex flex-1 flex-col pt-3">
        <h3 className="line-clamp-2 font-sans leading-snug font-medium">
          {/* The link covers the whole card; the buttons sit above it. */}
          <Link href={`/product/${product.slug}`} className="after:absolute after:inset-0 group-hover:text-navy-700">
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
          <Price price={product.price} compareAt={product.compareAtPrice} />
          <QuickAdd product={product} />
        </div>
      </div>
      <WishlistButton slug={product.slug} name={product.name} className="absolute top-1.5 right-1.5 z-10" />
    </article>
  );
}
