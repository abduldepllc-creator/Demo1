import { Banknote, Landmark, Smartphone, type LucideIcon } from "lucide-react";
import { paymentLabels, paymentMethods } from "@/config/payments";
import { formatPrice } from "@/lib/utils";
import type { PaymentMethod, StoreSettings } from "@/types";

const icons: Record<PaymentMethod, LucideIcon> = {
  cod: Banknote,
  bank: Landmark,
  easypaisa: Smartphone,
  jazzcash: Smartphone,
};

/** The ways to pay that are switched on in the admin settings. */
export function PaymentChoice({
  payments,
  total,
  error,
}: {
  payments: StoreSettings["payments"];
  total: number;
  error?: string;
}) {
  const open = paymentMethods.filter((method) => payments[method] !== undefined);
  return (
    <div role="radiogroup" aria-label="Payment" className="space-y-3">
      {open.map((method, index) => {
        const Icon = icons[method];
        return (
          <label
            key={method}
            className="group flex cursor-pointer items-start gap-4 rounded-xl border-2 border-line p-4 transition-colors hover:border-navy-700/50 has-checked:border-navy-700 has-checked:bg-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy-700"
          >
            <input
              type="radio"
              name="payment"
              value={method}
              defaultChecked={index === 0}
              className="mt-1 size-5 shrink-0 accent-navy-900"
            />
            <span className="flex-1">
              <strong className="block">{paymentLabels[method]}</strong>
              <span className="hidden text-muted group-has-checked:block">
                {method === "cod"
                  ? `Pay ${formatPrice(total)} to the rider when your order arrives.`
                  : `Place your order first. The next page shows the account to send ${formatPrice(total)} to.`}
              </span>
            </span>
            <Icon aria-hidden className="size-7 shrink-0 text-orange-500" strokeWidth={1.75} />
          </label>
        );
      })}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
