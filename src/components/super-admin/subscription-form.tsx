"use client";

import { useActionState } from "react";
import { updateSubscriptionAction } from "@/actions/super-admin/shops";
import type { FormState } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria, selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { SubscriptionStatus } from "@/types/models";
import type { PlanOption } from "./create-shop-form";
import { SUBSCRIPTION_STATUS_LABELS } from "./status-badges";

export function SubscriptionForm({
  shopId,
  plans,
  current,
}: {
  shopId: string;
  plans: PlanOption[];
  current: { planId: string; status: SubscriptionStatus; periodEnd: string };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    updateSubscriptionAction,
    {},
  );
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="shopId" value={shopId} />
      {state.ok ? <Alert tone="info">{state.message}</Alert> : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="planId" label="Plan" error={e.planId}>
          <select
            {...fieldAria("planId", e.planId)}
            className={selectClass}
            defaultValue={v.planId ?? current.planId}
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.priceMonthly.toFixed(2)}/month)
              </option>
            ))}
          </select>
        </Field>
        <Field id="status" label="Status" error={e.status}>
          <select
            {...fieldAria("status", e.status)}
            className={selectClass}
            defaultValue={v.status ?? current.status}
          >
            {Object.entries(SUBSCRIPTION_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="periodEnd" label="Current period ends" error={e.periodEnd}>
          <Input
            {...fieldAria("periodEnd", e.periodEnd)}
            type="date"
            defaultValue={v.periodEnd ?? current.periodEnd}
          />
        </Field>
      </div>
      <p className="text-xs text-slate-500">
        Changing the subscription does not suspend the shop. Use &ldquo;Suspend shop&rdquo; below to
        block access.
      </p>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save subscription"}
        </Button>
      </div>
    </form>
  );
}
