import { formatPrice, shippingFor } from "@/lib/utils";
import type { StoreSettings } from "@/types";

export function CartTotals({ subtotal, settings }: { subtotal: number; settings: StoreSettings }) {
  const shipping = shippingFor(subtotal, settings);
  const missing = (settings.freeShippingThreshold ?? 0) - subtotal;
  return (
    <>
      <dl className="space-y-2">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd>{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-xl font-bold">
          <dt>Total</dt>
          <dd>{formatPrice(subtotal + shipping)}</dd>
        </div>
      </dl>
      {shipping > 0 && missing > 0 && (
        <p className="mt-3 text-sm text-muted">Add {formatPrice(missing)} more for free delivery.</p>
      )}
    </>
  );
}
