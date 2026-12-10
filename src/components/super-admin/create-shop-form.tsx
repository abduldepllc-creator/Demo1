"use client";

import { Check, CreditCard, Eye, EyeOff, Sparkles, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { createShopAction } from "@/actions/super-admin/shops";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { FormSection } from "@/components/ui/form-section";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils/cn";
import { slugify } from "@/lib/validations/platform";
import { CURRENCY, CURRENCY_NAME, CURRENCY_SYMBOL, formatMoney } from "@/lib/utils/format";

export type PlanOption = { id: string; name: string; priceMonthly: number };

/** A readable random password: letters + digits, always at least one of each. */
function generatePassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const pool = letters + digits;
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  const chars = Array.from(bytes, (b) => pool[b % pool.length]);
  chars[0] = letters[bytes[0] % letters.length];
  chars[11] = digits[bytes[11] % digits.length];
  return chars.join("");
}

export function CreateShopForm({ plans }: { plans: PlanOption[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createShopAction, {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};

  // Slug and receipt prefix follow the name until edited by hand.
  const [name, setName] = useState(v.name ?? "");
  const [slug, setSlug] = useState(v.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(v.slug));
  const [prefix, setPrefix] = useState(v.receiptPrefix ?? "");
  const [prefixTouched, setPrefixTouched] = useState(Boolean(v.receiptPrefix));
  const [planId, setPlanId] = useState(v.planId ?? plans[0]?.id ?? "");
  const [trialDays, setTrialDays] = useState(v.trialDays ?? "14");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Restore the typed values when the server sends the form back with errors.
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.values) {
      setName(state.values.name ?? "");
      setSlug(state.values.slug ?? "");
      setPrefix(state.values.receiptPrefix ?? "");
      setPlanId(state.values.planId ?? plans[0]?.id ?? "");
      setTrialDays(state.values.trialDays ?? "14");
    }
  }

  function onNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
    if (!prefixTouched) {
      setPrefix(
        value
          .split(/\s+/)
          .filter(Boolean)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 4),
      );
    }
  }

  const plan = plans.find((p) => p.id === planId);
  const trial = Number(trialDays) || 0;

  return (
    <form action={action} noValidate className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {Object.keys(e).length > 0 && !state.error ? (
          <Alert tone="error">Please fix the highlighted fields.</Alert>
        ) : null}

        <FormSection
          step={1}
          icon={Store}
          title="Shop details"
          description="How the shop appears on receipts."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label="Shop name" error={e.name}>
              <Input
                {...fieldAria("name", e.name)}
                value={name}
                onChange={(ev) => onNameChange(ev.target.value)}
                placeholder="e.g. Green Valley Grocery"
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
              <Input {...fieldAria("phone", e.phone)} type="tel" defaultValue={v.phone} />
            </Field>
            <div className="sm:col-span-2">
              <Field id="address" label="Address (optional)" error={e.address}>
                <Input {...fieldAria("address", e.address)} defaultValue={v.address} />
              </Field>
            </div>
            <Field id="currency" label="Currency" hint="The same for every shop on the platform">
              {/* Display only: no name, so it is never submitted. */}
              <Input
                id="currency"
                aria-describedby="currency-hint"
                value={`${CURRENCY_NAME} (${CURRENCY_SYMBOL}, ${CURRENCY})`}
                readOnly
                className="bg-slate-50 text-slate-600"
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
              hint={`Receipts will be numbered like ${prefix || "GV"}-000001`}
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
        </FormSection>

        <FormSection
          step={2}
          icon={CreditCard}
          title="Subscription"
          description="Plans can be changed later."
        >
          <div role="radiogroup" aria-label="Plan" className="grid gap-3 sm:grid-cols-3">
            {plans.map((p) => {
              const selected = p.id === planId;
              return (
                <label
                  key={p.id}
                  className={cn(
                    "relative cursor-pointer rounded-xl border p-4 transition-colors",
                    selected
                      ? "border-brand-500 bg-brand-50/50 ring-brand-500/20 ring-2"
                      : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <input
                    type="radio"
                    name="planId"
                    value={p.id}
                    checked={selected}
                    onChange={() => setPlanId(p.id)}
                    className="sr-only"
                  />
                  {selected ? (
                    <span className="bg-brand-600 absolute top-3 right-3 rounded-full p-0.5 text-white">
                      <Check className="size-3" aria-hidden />
                    </span>
                  ) : null}
                  <span className="block text-sm font-semibold text-slate-900">{p.name}</span>
                  <span className="mt-1 block text-xl font-semibold text-slate-900 tabular-nums">
                    {formatMoney(p.priceMonthly)}
                    <span className="text-xs font-normal text-slate-500">/month</span>
                  </span>
                </label>
              );
            })}
          </div>
          {e.planId ? <p className="mt-2 text-sm text-rose-600">{e.planId}</p> : null}
          <div className="mt-4 max-w-xs">
            <Field
              id="trialDays"
              label="Free trial (days)"
              error={e.trialDays}
              hint="0 = start a paid month now"
            >
              <Input
                {...fieldAria("trialDays", e.trialDays)}
                type="number"
                min={0}
                max={365}
                value={trialDays}
                onChange={(ev) => setTrialDays(ev.target.value)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          step={3}
          icon={UserRound}
          title="Shop owner account"
          description="The owner signs in with these details as the shop's Shop Admin. Share the password securely."
        >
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
            <div className="sm:col-span-2">
              <Field
                id="ownerPassword"
                label="Temporary password"
                error={e.ownerPassword}
                hint="At least 8 characters, with a letter and a number"
              >
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      {...fieldAria("ownerPassword", e.ownerPassword)}
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(ev) => setPassword(ev.target.value)}
                      className="pr-10 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setPassword(generatePassword());
                      setShowPassword(true);
                    }}
                  >
                    <Sparkles className="size-4" aria-hidden /> Generate
                  </Button>
                </div>
              </Field>
            </div>
          </div>
        </FormSection>
      </div>

      {/* Live summary */}
      <aside className="lg:sticky lg:top-8 lg:self-start">
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Preview</p>
          <div className="mt-4 flex items-center gap-3">
            <Avatar name={name || "New shop"} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{name || "New shop"}</p>
              <p className="truncate text-sm text-slate-500">{slug || "shop-address"}</p>
            </div>
          </div>
          <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Plan</dt>
              <dd className="font-medium text-slate-900">
                {plan ? `${plan.name} · ${formatMoney(plan.priceMonthly)}/mo` : "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Billing</dt>
              <dd className="font-medium text-slate-900">
                {trial > 0 ? `${trial}-day free trial` : "Starts today"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">First receipt</dt>
              <dd className="font-mono text-slate-900">{prefix || "GV"}-000001</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-col gap-2">
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Creating…" : "Create shop"}
            </Button>
            <Link
              href="/admin/shops"
              className="rounded-lg py-2 text-center text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel
            </Link>
          </div>
        </div>
      </aside>
    </form>
  );
}
