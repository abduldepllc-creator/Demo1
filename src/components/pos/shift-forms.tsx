"use client";

import { useActionState } from "react";
import { closeShiftAction, openShiftAction } from "@/actions/cashier/pos";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/forms";
import { CURRENCY_SYMBOL, formatMoney } from "@/lib/utils/format";

export function OpenShiftForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(openShiftAction, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.ok ? <Alert tone="info">{state.message}</Alert> : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field
        id="openingCash"
        label="Cash in the drawer now"
        error={e.openingCash}
        hint="Count the float before your first sale"
      >
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-slate-400">
            {CURRENCY_SYMBOL}
          </span>
          <Input
            {...fieldAria("openingCash", e.openingCash)}
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            defaultValue="0"
            className="h-12 pl-10 text-lg font-medium tabular-nums"
          />
        </div>
      </Field>
      <Button type="submit" size="lg" variant="success" disabled={pending}>
        {pending ? "Opening…" : "Open shift"}
      </Button>
    </form>
  );
}

export function CloseShiftForm({ expectedCash }: { expectedCash: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(closeShiftAction, {});
  const e = state.fieldErrors ?? {};
  const money = formatMoney;

  if (state.ok) return <Alert tone="info">{state.message}</Alert>;

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <p className="text-sm text-slate-600">
        Count all the cash in the drawer and enter the total. The system expects{" "}
        <strong className="text-slate-900">{money(expectedCash)}</strong> (float + cash sales).
      </p>
      <Field id="countedCash" label="Cash counted" error={e.countedCash}>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-slate-400">
            {CURRENCY_SYMBOL}
          </span>
          <Input
            {...fieldAria("countedCash", e.countedCash)}
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            className="h-12 pl-10 text-lg font-medium tabular-nums"
          />
        </div>
      </Field>
      <Field
        id="notes"
        label="Notes (optional)"
        error={e.notes}
        hint="e.g. why the drawer is over or short"
      >
        <Input {...fieldAria("notes", e.notes)} />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Closing…" : "Close shift"}
      </Button>
    </form>
  );
}
