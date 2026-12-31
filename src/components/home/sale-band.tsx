import Link from "next/link";
import { SpeedLines } from "@/components/effects/speed-lines";
import { ProductRail } from "@/components/product/product-rail";
import type { ProductCardData } from "@/types";
import { SaleTimer } from "./sale-timer";

/** The sale on a slanted navy band across the whole screen. */
export function SaleBand({ products, endsAt }: { products: ProductCardData[]; endsAt: string | null }) {
  if (products.length === 0) return null;
  return (
    <section className="offscreen on-navy relative isolate mt-16 bg-navy-900 py-16 text-white [clip-path:polygon(0_0,100%_3rem,100%_100%,0_calc(100%-3rem))] sm:mt-24 sm:py-24">
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
        <div className="aurora" />
        <SpeedLines />
        <div className="k-arm absolute inset-y-0 right-0 w-1/3 opacity-90" />
      </div>
      <div className="container-page">
        <div className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-3">
          <h2 className="text-4xl font-semibold italic sm:text-6xl">On sale now</h2>
          {endsAt && <SaleTimer endsAt={endsAt} />}
          <Link href="/products?sale=1" className="btn btn-primary">
            See the full sale
          </Link>
        </div>
        <ProductRail products={products} label="On sale" />
      </div>
    </section>
  );
}
