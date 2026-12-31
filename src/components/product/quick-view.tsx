"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchProduct } from "@/actions/cart";
import { Drawer } from "@/components/ui/drawer";
import { useUi } from "@/stores/ui";
import type { Product, StoreSettings } from "@/types";

// Downloaded when the first quick view opens.
const ProductGallery = dynamic(() => import("./product-gallery").then((m) => m.ProductGallery));
const PurchasePanel = dynamic(() => import("./purchase-panel").then((m) => m.PurchasePanel));

/** A window with the photos, options and buy buttons of a product. */
export function QuickView({ settings }: { settings: StoreSettings }) {
  const slug = useUi((state) => state.quickView);
  const setQuickView = useUi((state) => state.setQuickView);
  const [result, setResult] = useState<{ slug: string; product: Product | null } | null>(null);
  const close = () => setQuickView(null);

  useEffect(() => {
    if (!slug) return;
    let current = true;
    fetchProduct(slug)
      .then((product) => current && setResult({ slug, product }))
      .catch(() => current && setResult({ slug, product: null }));
    return () => {
      current = false;
    };
  }, [slug]);

  const loading = result?.slug !== slug;
  const product = loading ? null : result?.product;
  return (
    <Drawer
      open={slug !== null}
      onClose={close}
      title={product?.name ?? "Quick view"}
      side="center"
      className="max-w-4xl"
    >
      <div className="overflow-y-auto p-5 sm:p-7">
        {loading ? (
          <div role="status" aria-label="Loading product" className="grid gap-7 md:grid-cols-2">
            <div className="skeleton aspect-square" />
            <div className="skeleton min-h-60" />
          </div>
        ) : product ? (
          <div className="grid gap-7 md:grid-cols-2">
            <ProductGallery images={product.images} name={product.name} />
            <div>
              {product.shortDescription && <p className="mb-4 text-muted">{product.shortDescription}</p>}
              <PurchasePanel product={product} settings={settings} onDone={close} />
              <Link href={`/product/${product.slug}`} onClick={close} className="link mt-5 inline-block">
                See all details
              </Link>
            </div>
          </div>
        ) : (
          <p className="py-10 text-center">This product did not load. Close this window and try again.</p>
        )}
      </div>
    </Drawer>
  );
}
