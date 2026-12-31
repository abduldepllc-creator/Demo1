"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { QuantityInput } from "@/components/ui/quantity-input";
import { formatOptions, formatPrice } from "@/lib/utils";
import { useCart, type CartLine } from "@/stores/cart";

export function CartLineItem({ line, onNavigate }: { line: CartLine; onNavigate?: () => void }) {
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);
  return (
    <li className="flex gap-4 border-b border-line py-4 last:border-0">
      <span className="relative size-20 shrink-0 rounded-lg bg-surface sm:size-24">
        {line.image && <Image src={line.image} alt="" fill sizes="96px" className="object-contain p-2" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <Link
            href={`/product/${line.slug}`}
            onClick={onNavigate}
            className="leading-snug font-medium hover:text-navy-700"
          >
            {line.name}
          </Link>
          <p className="font-semibold whitespace-nowrap">{formatPrice(line.price * line.quantity)}</p>
        </div>
        <p className="text-sm text-muted">
          {[formatOptions(line.options), line.quantity > 1 && `${formatPrice(line.price)} each`]
            .filter(Boolean)
            .join(", ")}
        </p>
        <div className="mt-2 flex items-center justify-between">
          {line.stock > 0 ? (
            <QuantityInput
              value={line.quantity}
              max={line.stock}
              onChange={(quantity) => setQuantity(line.variantId, quantity)}
              label={`Quantity of ${line.name}`}
            />
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => remove(line.variantId)}
            aria-label={`Remove ${line.name}`}
            className="icon-btn text-muted hover:text-danger"
          >
            <Trash2 aria-hidden className="size-5" />
          </button>
        </div>
        {line.quantity > line.stock && (
          <p role="alert" className="mt-1 text-sm font-medium text-danger">
            {line.stock === 0
              ? "Sold out. Remove it to continue."
              : `Only ${line.stock} left. Lower the quantity.`}
          </p>
        )}
      </div>
    </li>
  );
}
