"use client";

import { BellRing } from "lucide-react";
import { useActionState } from "react";
import { askForStock } from "@/actions/engage";
import { useOrders } from "@/stores/orders";

/** Takes the place of the buy buttons while something is sold out. */
export function StockRequest({ variantId }: { variantId: string }) {
  const [state, action, pending] = useActionState(askForStock, {});
  const phone = useOrders((saved) => saved.customer.phone);
  if (state.done) {
    return (
      <p role="status" className="animate-rise mt-5 flex items-center gap-3 rounded-xl bg-success/10 p-4 font-semibold text-success">
        <BellRing aria-hidden className="size-5 shrink-0" />
        Done. We will message you when it is back.
      </p>
    );
  }
  return (
    <form action={action} noValidate className="animate-rise mt-5 rounded-xl bg-surface p-4">
      <p className="mb-2 flex items-center gap-2 font-semibold">
        <BellRing aria-hidden className="size-5 text-orange-500" />
        Tell me when it is back
      </p>
      <input type="hidden" name="variantId" value={variantId} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="flex gap-2">
        <input
          key={phone}
          name="phone"
          type="tel"
          autoComplete="tel"
          aria-label="Your mobile number"
          placeholder="0300 1234567"
          defaultValue={phone}
          aria-invalid={state.message ? true : undefined}
          className="field min-w-0 flex-1"
        />
        <button type="submit" disabled={pending} className="btn btn-dark">
          {pending ? "Sending…" : "Notify me"}
        </button>
      </div>
      {state.message && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
