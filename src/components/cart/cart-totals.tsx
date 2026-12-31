import { formatPrice, shippingFor } from "@/lib/utils";
import type { StoreSettings } from "@/types";

export function CartTotals({
  subtotal,
  settings,
  discount = 0,
}: {
  subtotal: number;
  settings: StoreSettings;
  discount?: number;
}) {
  const shipping = shippingFor(subtotal, settings);
  const goal = settings.freeShippingThreshold;
  return (
    <>
      {goal !== null && (
        <div className="mb-4">
          <p className="text-sm">
            {subtotal >= goal ? (
              <strong className="text-success">You have free delivery.</strong>
            ) : (
              <>
                Add <strong>{formatPrice(goal - subtotal)}</strong> more for free delivery.
              </>
            )}
          </p>
          <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-line">
            <div
              className="h-full origin-left rounded-full bg-linear-to-r from-orange-500 to-gold-400 transition-transform duration-500 ease-snap"
              style={{ transform: `scaleX(${Math.min(1, subtotal / goal)})` }}
            />
          </div>
        </div>
      )}
      <dl className="space-y-2">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd>{formatPrice(subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between font-medium text-success">
            <dt>Discount</dt>
            <dd>-{formatPrice(discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-xl font-bold">
          <dt>Total</dt>
          <dd>{formatPrice(subtotal - discount + shipping)}</dd>
        </div>
      </dl>
    </>
  );
}
