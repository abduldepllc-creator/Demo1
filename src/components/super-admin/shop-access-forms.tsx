"use client";

import { useActionState, useState } from "react";
import {
  deleteShopAction,
  reactivateShopAction,
  suspendShopAction,
} from "@/actions/super-admin/shops";
import type { FormState } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ShopStatus } from "@/types/models";

/** Suspend (with a required reason) or reactivate, depending on current status. */
export function ShopStatusForm({ shopId, status }: { shopId: string; status: ShopStatus }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    status === "active" ? suspendShopAction : reactivateShopAction,
    {},
  );
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-3" noValidate>
      <input type="hidden" name="shopId" value={shopId} />
      {state.ok ? <Alert tone="info">{state.message}</Alert> : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}

      {status === "active" ? (
        <>
          <p className="text-sm text-slate-600">
            Suspending blocks every user of this shop immediately: they cannot sign in and the
            database refuses their requests. No data is deleted.
          </p>
          <Field id="reason" label="Reason" error={e.reason} hint="Recorded in the activity log">
            <Input {...fieldAria("reason", e.reason)} placeholder="e.g. Payment overdue" />
          </Field>
          <Button type="submit" variant="secondary" disabled={pending} className="text-amber-800">
            {pending ? "Suspending…" : "Suspend shop"}
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            This shop is suspended. Reactivating restores access for all of its users.
          </p>
          <Field id="reason" label="Note (optional)" error={e.reason}>
            <Input {...fieldAria("reason", e.reason)} placeholder="e.g. Payment received" />
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? "Reactivating…" : "Reactivate shop"}
          </Button>
        </>
      )}
    </form>
  );
}

/** Permanent deletion. The user must type the shop's slug (re-checked on the server). */
export function DeleteShopForm({ shopId, slug }: { shopId: string; slug: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteShopAction, {});
  const [typed, setTyped] = useState("");
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-3" noValidate>
      <input type="hidden" name="shopId" value={shopId} />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <p className="text-sm text-slate-600">
        Permanently deletes the shop with <strong>all</strong> its products, sales, customers and
        staff accounts. This cannot be undone. Consider suspending instead.
      </p>
      <Field id="confirmSlug" label={`Type "${slug}" to confirm`} error={e.confirmSlug}>
        <Input
          {...fieldAria("confirmSlug", e.confirmSlug)}
          value={typed}
          onChange={(ev) => setTyped(ev.target.value)}
          autoComplete="off"
        />
      </Field>
      <Button
        type="submit"
        disabled={pending || typed !== slug}
        className="bg-red-600 hover:bg-red-700 focus-visible:outline-red-600"
      >
        {pending ? "Deleting…" : "Delete shop permanently"}
      </Button>
    </form>
  );
}
