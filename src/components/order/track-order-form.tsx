"use client";

import { useActionState, useState } from "react";
import { findOrder, type TrackState } from "@/actions/orders";
import { FormField } from "@/components/ui/form-field";
import type { Order } from "@/types";
import { OrderDetails } from "./order-details";
import { useLiveOrder } from "./order-live";

const initial: TrackState = { values: { orderNumber: "", phone: "" } };

export function TrackOrderForm() {
  const [state, action, pending] = useActionState(findOrder, initial);
  // A newer state of the order found, reported while the page is open.
  const [live, setLive] = useState<Order | null>(null);
  const order =
    live && live.orderNumber === state.order?.orderNumber && live.updatedAt > state.order.updatedAt
      ? live
      : state.order;
  useLiveOrder(state.order ? state.values : null, state.order?.updatedAt, setLive);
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
        {order && <OrderDetails order={order} />}
      </div>
    </>
  );
}
