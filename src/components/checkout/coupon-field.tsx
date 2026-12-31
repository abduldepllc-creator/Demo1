"use client";

import { TicketPercent, X } from "lucide-react";
import { useEffect, useState } from "react";
import { applyCoupon } from "@/actions/orders";
import { formatPrice } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import type { CouponCheck } from "@/types";

const reasons = {
  NOT_FOUND: "This code does not exist.",
  EXPIRED: "This code has ended.",
  USED_UP: "This code has been used up.",
  MIN_SUBTOTAL: "",
};

/** Checks the code in the cart again whenever the cart's value changes. */
export function useCoupon(subtotal: number) {
  const code = useCart((state) => state.coupon);
  const [answer, setAnswer] = useState<{ key: string; result: CouponCheck | null } | null>(null);
  const key = `${code}:${subtotal}`;

  useEffect(() => {
    if (!code || subtotal === 0) return;
    let current = true;
    applyCoupon(code, subtotal)
      .then((result) => current && setAnswer({ key, result }))
      .catch(() => current && setAnswer({ key, result: null }));
    return () => {
      current = false;
    };
  }, [code, subtotal, key]);

  const known = code !== "" && answer?.key === key;
  const result = known ? answer.result : null;
  let message = "";
  if (known && !result) message = "The code could not be checked. Please try again.";
  if (result && !result.ok) {
    message =
      result.reason === "MIN_SUBTOTAL"
        ? `Spend ${formatPrice(result.minSubtotal ?? 0)} or more to use this code.`
        : reasons[result.reason];
  }
  return {
    code,
    checking: code !== "" && subtotal > 0 && !known,
    discount: result?.ok ? result.discount : 0,
    message,
  };
}

export function CouponField({ coupon }: { coupon: ReturnType<typeof useCoupon> }) {
  const setCoupon = useCart((state) => state.setCoupon);
  const [draft, setDraft] = useState("");

  if (coupon.code && !coupon.message) {
    return (
      <div className="animate-rise flex items-center gap-3 rounded-lg border-2 border-dashed border-success bg-white py-1 pl-3">
        <TicketPercent aria-hidden className="size-5 text-success" />
        <p className="flex-1 font-semibold">
          {coupon.code}{" "}
          <span role="status" className="font-normal text-muted">
            {coupon.checking ? "checking…" : "applied"}
          </span>
        </p>
        <button
          type="button"
          onClick={() => setCoupon("")}
          aria-label="Remove discount code"
          className="icon-btn"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    );
  }
  const submit = () => draft.trim() && setCoupon(draft);
  return (
    <div>
      <div className="flex gap-2">
        <input
          aria-label="Discount code"
          placeholder="Discount code"
          autoComplete="off"
          maxLength={20}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // Apply the code instead of placing the order.
            event.preventDefault();
            submit();
          }}
          className="field min-w-0 flex-1 uppercase placeholder:normal-case"
        />
        <button type="button" onClick={submit} className="btn btn-outline">
          Apply
        </button>
      </div>
      {coupon.message && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {coupon.code}: {coupon.message}
        </p>
      )}
    </div>
  );
}
