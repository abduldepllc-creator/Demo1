"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createShopAction } from "@/actions/super-admin/shops";
import type { FormState } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria, selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/validations/platform";

export type PlanOption = { id: string; name: string; priceMonthly: number };

export function CreateShopForm({ plans }: { plans: PlanOption[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createShopAction, {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};

  // Slug follows the name until the user edits it by hand.
  const [name, setName] = useState(v.name ?? "");
  const [slug, setSlug] = useState(v.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(v.slug));
  const [prefix, setPrefix] = useState(v.receiptPrefix ?? "");
  const [prefixTouched, setPrefixTouched] = useState(Boolean(v.receiptPrefix));

  // Restore the typed values when the server sends the form back with errors.
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.values) {
      setName(state.values.name ?? "");
      setSlug(state.values.slug ?? "");
      setPrefix(state.values.receiptPrefix ?? "");
    }
  }

  function onNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
    if (!prefixTouched) {
      const initials = value
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 4);
      setPrefix(initials);
    }
  }

  return (
    <form action={action} className="space-y-8" noValidate>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {Object.keys(e).length > 0 && !state.error ? (
        <Alert tone="error">Please fix the highlighted fields.</Alert>
      ) : null}

      <fieldset className="space-y-4">
        <legend className="mb-2 text-base font-semibold text-slate-900">Shop</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="name" label="Shop name" error={e.name}>
            <Input
              {...fieldAria("name", e.name)}
              value={name}
              onChange={(ev) => onNameChange(ev.target.value)}
              required
            />
          </Field>
          <Field
            id="slug"
            label="Shop address (slug)"
            error={e.slug}
            hint="Unique ID, e.g. green-valley"
          >
            <Input
              {...fieldAria("slug", e.slug)}
              value={slug}
              onChange={(ev) => {
                setSlugTouched(true);
                setSlug(ev.target.value);
              }}
              required
            />
          </Field>
          <Field id="email" label="Shop email (optional)" error={e.email}>
            <Input {...fieldAria("email", e.email)} type="email" defaultValue={v.email} />
          </Field>
          <Field id="phone" label="Phone (optional)" error={e.phone}>
            <Input {...fieldAria("phone", e.phone)} defaultValue={v.phone} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="address" label="Address (optional)" error={e.address}>
              <Input {...fieldAria("address", e.address)} defaultValue={v.address} />
            </Field>
          </div>
          <Field
            id="currency"
            label="Currency"
            error={e.currency}
            hint="3-letter code, e.g. USD, EUR, PKR"
          >
            <Input
              {...fieldAria("currency", e.currency)}
              defaultValue={v.currency ?? "USD"}
              maxLength={3}
              className="uppercase"
            />
          </Field>
          <Field id="taxRate" label="Default tax rate (%)" error={e.taxRate}>
            <Input
              {...fieldAria("taxRate", e.taxRate)}
              type="number"
              min={0}
              max={100}
              step="0.01"
              defaultValue={v.taxRate ?? "0"}
            />
          </Field>
          <Field
            id="receiptPrefix"
            label="Receipt prefix"
            error={e.receiptPrefix}
            hint="Receipts will be numbered like GV-000001"
          >
            <Input
              {...fieldAria("receiptPrefix", e.receiptPrefix)}
              value={prefix}
              onChange={(ev) => {
                setPrefixTouched(true);
                setPrefix(ev.target.value.toUpperCase());
              }}
              maxLength={10}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-base font-semibold text-slate-900">Subscription</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="planId" label="Plan" error={e.planId}>
            <select
              {...fieldAria("planId", e.planId)}
              className={selectClass}
              defaultValue={v.planId ?? plans[0]?.id}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.priceMonthly.toFixed(2)}/month)
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="trialDays"
            label="Free trial (days)"
            error={e.trialDays}
            hint="0 = start a paid month immediately"
          >
            <Input
              {...fieldAria("trialDays", e.trialDays)}
              type="number"
              min={0}
              max={365}
              defaultValue={v.trialDays ?? "14"}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-base font-semibold text-slate-900">Shop owner account</legend>
        <p className="text-sm text-slate-500">
          The owner signs in with this email and password as the shop&apos;s Shop Admin. Share the
          password with them securely.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ownerName" label="Owner full name" error={e.ownerName}>
            <Input {...fieldAria("ownerName", e.ownerName)} defaultValue={v.ownerName} />
          </Field>
          <Field id="ownerEmail" label="Owner email" error={e.ownerEmail}>
            <Input
              {...fieldAria("ownerEmail", e.ownerEmail)}
              type="email"
              autoComplete="off"
              defaultValue={v.ownerEmail}
            />
          </Field>
          <Field
            id="ownerPassword"
            label="Temporary password"
            error={e.ownerPassword}
            hint="At least 8 characters, with a letter and a number"
          >
            <Input
              {...fieldAria("ownerPassword", e.ownerPassword)}
              type="password"
              autoComplete="new-password"
            />
          </Field>
        </div>
      </fieldset>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-6">
        <Link href="/admin/shops" className="text-sm text-slate-600 hover:underline">
          Cancel
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create shop"}
        </Button>
      </div>
    </form>
  );
}
