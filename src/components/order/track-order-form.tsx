"use client";

import { useActionState } from "react";
import { findOrder, type TrackState } from "@/actions/orders";
import { FormField } from "@/components/ui/form-field";
import { OrderDetails } from "./order-details";

const initial: TrackState = { values: { orderNumber: "", phone: "" } };

export function TrackOrderForm() {
  const [state, action, pending] = useActionState(findOrder, initial);
  return (
    <>
      <form action={action} noValidate className="grid items-start gap-5 sm:grid-cols-2">
        <FormField label="Order number" name="orderNumber" error={state.fields?.orderNumber}>
          {(field) => (
            <input
              {...field}
              defaultValue={state.values.orderNumber}
              placeholder="KK-100001"
              autoComplete="off"
            />
          )}
        </FormField>
        <FormField label="Mobile number" name="phone" error={state.fields?.phone}>
          {(field) => (
            <input
              {...field}
              type="tel"
              autoComplete="tel"
              defaultValue={state.values.phone}
              placeholder="0300 1234567"
            />
          )}
        </FormField>
        <button type="submit" disabled={pending} className="btn btn-dark sm:col-span-2 sm:justify-self-start">
          {pending ? "Looking…" : "Track order"}
        </button>
      </form>
      <div aria-live="polite" className="mt-8">
        {state.message && <p className="font-medium text-danger">{state.message}</p>}
        {state.order && <OrderDetails order={state.order} />}
      </div>
    </>
  );
}
