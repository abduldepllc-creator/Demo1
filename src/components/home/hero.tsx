import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/utils";
import type { ProductCardData } from "@/types";

const spots = [
  "bottom-[4%] left-[2%] w-[46%]",
  "top-[4%] left-[36%] w-[40%]",
  "right-[0%] bottom-[8%] w-[42%]",
];

/** The three products come from the catalogue: the newest ones marked "featured". */
export function Hero({ products }: { products: ProductCardData[] }) {
  return (
    <section className="on-navy overflow-hidden bg-navy-900 text-white">
      <div className="container-page grid items-center gap-x-8 md:grid-cols-[1fr_1.15fr]">
        <div className="pt-12 pb-4 md:py-20">
          <h1 className="text-5xl leading-[1.02] font-semibold italic sm:text-6xl lg:text-7xl">
            Shop smart.
            <br />
            Shop better.
          </h1>
          <p className="mt-5 max-w-md text-lg text-white/85">
            Home, fashion, sports and everyday finds from Lahore. Order online and pay cash when it
            reaches your door.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/products" className="btn btn-primary min-h-12 px-7">
              Shop all products
            </Link>
            <Link
              href="/products?sale=1"
              className="btn min-h-12 border border-white/40 px-7 text-white hover:border-white hover:bg-white/10"
            >
              See the sale
            </Link>
          </div>
        </div>
        <div className="relative mx-auto aspect-[5/4] w-full max-w-2xl md:aspect-auto md:h-full md:min-h-[30rem]">
          <div aria-hidden className="k-arm absolute inset-y-0 left-0" />
          {products.slice(0, 3).map((product, index) => (
            <Link
              key={product.id}
              href={`/product/${product.slug}`}
              className={`group absolute ${spots[index]}`}
            >
              <Image
                src={product.images[0].url}
                alt={product.name}
                width={400}
                height={400}
                sizes="(min-width: 768px) 280px, 45vw"
                loading="eager"
                fetchPriority={index === 0 ? "high" : "auto"}
                className="drop-shadow-2xl transition-transform duration-300 group-hover:-translate-y-1.5"
              />
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-md bg-white px-2.5 py-1 text-sm font-bold whitespace-nowrap text-ink shadow-md">
                {formatPrice(product.price)}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
