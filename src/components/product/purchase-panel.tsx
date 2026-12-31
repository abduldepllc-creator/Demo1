"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StickyBuyBar } from "./sticky-buy-bar";
import { ShareButton } from "@/components/ui/share-button";
import { QuantityInput } from "@/components/ui/quantity-input";
import { WhatsAppLink } from "@/components/ui/whatsapp";
import { site } from "@/config/site";
import { cartMessage } from "@/lib/whatsapp";
import { useCart } from "@/stores/cart";
import type { Product, ProductOptions, StoreSettings } from "@/types";
import { DeliveryEstimate } from "./delivery-estimate";
import { Price } from "./price";
import { StockRequest } from "./stock-request";
import { WishlistButton } from "./wishlist-button";

/** Price, options, quantity and the buy buttons. */
export function PurchasePanel({
  product,
  settings,
  onDone,
}: {
  product: Product;
  settings: StoreSettings;
  /** Called after adding, to close the quick view. */
  onDone?: () => void;
}) {
  const router = useRouter();
  const add = useCart((state) => state.add);
  const setOpen = useCart((state) => state.setOpen);
  const { variants } = product;
  const optionNames = [...new Set(variants.flatMap((v) => Object.keys(v.options)))];

  const [selected, setSelected] = useState<ProductOptions>(
    () => (variants.find((v) => v.stock > 0) ?? variants[0])?.options ?? {},
  );
  const [quantity, setQuantity] = useState(1);

  const matches = (options: ProductOptions, wanted: ProductOptions) =>
    optionNames.every((name) => options[name] === wanted[name]);
  const variant = variants.find((v) => matches(v.options, selected));
  const stock = variant?.stock ?? 0;
  const amount = Math.max(1, Math.min(quantity, stock));
  const price = variant?.price ?? product.price;

  function addToCart() {
    if (!variant) return;
    add(
      {
        variantId: variant.id,
        slug: product.slug,
        name: product.name,
        options: variant.options,
        price: variant.price,
        stock: variant.stock,
        image: product.images[0]?.url ?? null,
      },
      amount,
    );
    onDone?.();
  }

  return (
    <div>
      <Price large price={price} compareAt={product.compareAtPrice} />

      {optionNames.map((name) => {
        const values = [...new Set(variants.map((v) => v.options[name]).filter(Boolean))];
        return (
          <fieldset key={name} className="mt-6">
            <legend className="font-semibold">
              {name}: <span className="font-normal">{selected[name]}</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {values.map((value) => {
                const candidate = variants.find((v) => matches(v.options, { ...selected, [name]: value }));
                const soldOut = !candidate || candidate.stock < 1;
                return (
                  <label
                    key={value}
                    className="relative flex min-h-11 min-w-12 cursor-pointer items-center justify-center rounded-lg border border-line px-3.5 font-medium hover:border-navy-700 has-checked:border-navy-900 has-checked:bg-navy-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy-700"
                  >
                    <input
                      type="radio"
                      name={name}
                      value={value}
                      checked={selected[name] === value}
                      onChange={() => setSelected((current) => ({ ...current, [name]: value }))}
                      className="sr-only"
                    />
                    <span className={soldOut ? "line-through opacity-60" : ""}>{value}</span>
                    {soldOut && <span className="sr-only"> (sold out)</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <p
        aria-live="polite"
        className={`mt-6 font-medium ${stock === 0 ? "text-danger" : stock <= 5 ? "text-orange-700" : "text-success"}`}
      >
        {stock === 0 ? "Sold out" : stock <= 5 ? `Only ${stock} left` : "In stock"}
        {stock > 0 && (
          <span className="font-normal text-muted">
            {". "}
            <DeliveryEstimate days={settings.deliveryDays} />
          </span>
        )}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <QuantityInput value={amount} max={stock} onChange={setQuantity} label="Quantity" />
        <WishlistButton slug={product.slug} name={product.name} className="border border-line" />
        {!onDone && <ShareButton title={product.name} />}
      </div>
      {variant && stock === 0 && <StockRequest key={variant.id} variantId={variant.id} />}
      <div className={`mt-4 grid gap-3 sm:grid-cols-2 ${stock === 0 ? "hidden" : ""}`}>
        <button type="button" disabled={stock === 0} onClick={addToCart} className="btn btn-dark min-h-12">
          Add to cart
        </button>
        <button
          type="button"
          disabled={stock === 0}
          onClick={() => {
            addToCart();
            setOpen(false);
            router.push("/checkout");
          }}
          className="btn btn-primary min-h-12"
        >
          Buy now
        </button>
      </div>
      {!onDone && (
        <StickyBuyBar name={product.name} price={price} disabled={stock === 0} onAdd={addToCart} />
      )}
      {settings.whatsapp && stock > 0 && (
        <WhatsAppLink
          number={settings.whatsapp}
          message={cartMessage([{ name: product.name, options: selected, quantity: amount, price }], settings, {
            link: `${site.url}/product/${product.slug}`,
          })}
          className="mt-3 min-h-12 w-full"
        >
          Order on WhatsApp
        </WhatsAppLink>
      )}
    </div>
  );
}
