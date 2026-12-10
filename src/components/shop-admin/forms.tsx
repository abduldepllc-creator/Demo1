"use client";

import { ArrowDownToLine, Ban, ClipboardCheck, PackageX } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { createCategoryAction, renameCategoryAction } from "@/actions/shop-admin/catalog";
import {
  createCashierAction,
  createCustomerAction,
  recordMovementAction,
  resetCashierPasswordAction,
  updateCashierAction,
  updateCustomerAction,
  updateSettingsAction,
  voidSaleAction,
} from "@/actions/shop-admin/operations";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria, selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import type { FormState } from "@/lib/forms";
import { CURRENCY, CURRENCY_NAME, CURRENCY_SYMBOL } from "@/lib/utils/format";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

/**
 * useActionState with the Server Action passed straight through, so forms
 * also work before JavaScript loads (progressive enhancement). React resets
 * the form after each submit; fields refill from `v` (echoed values) after an
 * error and start empty after a success.
 */
function useFormAction(action: Action) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  return { state, formAction, pending, e: state.fieldErrors ?? {}, v: state.values ?? {} };
}

function Messages({ state }: { state: FormState }) {
  return (
    <>
      {state.ok && state.message ? <Alert tone="success">{state.message}</Alert> : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
export function AddCategoryForm() {
  const { state, formAction, pending, e, v } = useFormAction(createCategoryAction);
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <Messages state={state} />
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Field id="name" label="New category" error={e.name}>
            <Input
              {...fieldAria("name", e.name)}
              defaultValue={v.name}
              placeholder="e.g. Beverages"
            />
          </Field>
        </div>
        <Button type="submit" disabled={pending}>
          Add
        </Button>
      </div>
    </form>
  );
}

export function RenameCategoryForm({ id, name }: { id: string; name: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    renameCategoryAction,
    {},
  );
  const error = state.fieldErrors?.name ?? state.error;
  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="categoryId" value={id} />
      <Input
        name="name"
        defaultValue={name}
        aria-label={`Name of ${name}`}
        aria-invalid={error ? true : undefined}
        className="h-8 max-w-60"
      />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        Rename
      </Button>
      {error ? <span className="text-xs text-rose-600">{error}</span> : null}
      {state.ok ? <span className="text-xs text-emerald-700">{state.message}</span> : null}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
export type StockOption = { id: string; name: string; unit: string; stock: number };

const MOVEMENT_TYPES = {
  purchase: {
    label: "Received",
    help: "Stock delivered",
    qty: "Quantity received",
    icon: ArrowDownToLine,
    on: "border-emerald-400 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/15",
  },
  damage: {
    label: "Damaged",
    help: "Lost or expired",
    qty: "Quantity lost",
    icon: PackageX,
    on: "border-rose-400 bg-rose-50 text-rose-800 ring-2 ring-rose-500/15",
  },
  adjustment: {
    label: "Stock count",
    help: "Set what you counted",
    qty: "Counted quantity",
    icon: ClipboardCheck,
    on: "border-sky-400 bg-sky-50 text-sky-800 ring-2 ring-sky-500/15",
  },
} as const;

export function MovementForm({
  products,
  defaultProductId,
}: {
  products: StockOption[];
  defaultProductId?: string;
}) {
  const { state, formAction, pending, e, v } = useFormAction(recordMovementAction);
  const [type, setType] = useState<keyof typeof MOVEMENT_TYPES>(
    (v.type as keyof typeof MOVEMENT_TYPES) ?? "purchase",
  );
  const [productId, setProductId] = useState(
    v.productId ?? defaultProductId ?? products[0]?.id ?? "",
  );
  const selected = products.find((p) => p.id === productId);

  if (products.length === 0) {
    return <p className="text-sm text-slate-500">Add a product that tracks stock first.</p>;
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <Messages state={state} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700">What happened?</legend>
        <div className="grid grid-cols-3 gap-2">
          {(
            Object.entries(MOVEMENT_TYPES) as [
              keyof typeof MOVEMENT_TYPES,
              (typeof MOVEMENT_TYPES)[keyof typeof MOVEMENT_TYPES],
            ][]
          ).map(([value, t]) => {
            const Icon = t.icon;
            return (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-2 py-3 text-center transition-colors",
                  type === value ? t.on : "border-slate-200 text-slate-600 hover:border-slate-300",
                )}
              >
                <input
                  type="radio"
                  name="type"
                  value={value}
                  checked={type === value}
                  onChange={() => setType(value)}
                  className="sr-only"
                />
                <Icon className="size-5" aria-hidden />
                <span className="text-sm font-medium">{t.label}</span>
                <span className="text-[11px] opacity-75">{t.help}</span>
              </label>
            );
          })}
        </div>
        {e.type ? <p className="mt-1 text-sm text-rose-600">{e.type}</p> : null}
      </fieldset>
      <Field
        id="productId"
        label="Product"
        error={e.productId}
        hint={selected ? `In stock now: ${selected.stock} ${selected.unit}` : undefined}
      >
        <select
          {...fieldAria("productId", e.productId)}
          className={selectClass}
          value={productId}
          onChange={(ev) => setProductId(ev.target.value)}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.stock} {p.unit})
            </option>
          ))}
        </select>
      </Field>
      <Field id="quantity" label={MOVEMENT_TYPES[type].qty} error={e.quantity}>
        <Input
          {...fieldAria("quantity", e.quantity)}
          type="number"
          min={0}
          step="any"
          defaultValue={v.quantity}
        />
      </Field>
      <Field id="note" label="Note (optional)" error={e.note}>
        <Input
          {...fieldAria("note", e.note)}
          defaultValue={v.note}
          placeholder="e.g. Supplier invoice #123"
        />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Record stock change"}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------
export function CreateCashierForm({ disabledReason }: { disabledReason?: string }) {
  const { state, formAction, pending, e, v } = useFormAction(createCashierAction);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <Messages state={state} />
      {disabledReason ? <Alert tone="warning">{disabledReason}</Alert> : null}
      <div className="grid gap-4">
        <Field id="fullName" label="Full name" error={e.fullName}>
          <Input {...fieldAria("fullName", e.fullName)} defaultValue={v.fullName} />
        </Field>
        <Field id="email" label="Email (used to sign in)" error={e.email}>
          <Input
            {...fieldAria("email", e.email)}
            type="email"
            autoComplete="off"
            defaultValue={v.email}
          />
        </Field>
        <Field
          id="password"
          label="Password"
          error={e.password}
          hint="At least 8 characters, a letter and a number"
        >
          <Input
            {...fieldAria("password", e.password)}
            type="password"
            autoComplete="new-password"
          />
        </Field>
        <Field
          id="maxDiscountPercent"
          label="Max discount (%)"
          error={e.maxDiscountPercent}
          hint="Highest discount per item the cashier may give"
        >
          <Input
            {...fieldAria("maxDiscountPercent", e.maxDiscountPercent)}
            type="number"
            min={0}
            max={100}
            step="0.5"
            defaultValue={v.maxDiscountPercent ?? "0"}
          />
        </Field>
      </div>
      <Button type="submit" className="w-full" disabled={pending || Boolean(disabledReason)}>
        {pending ? "Adding…" : "Add cashier"}
      </Button>
    </form>
  );
}

export function EditCashierForm({
  cashier,
}: {
  cashier: { id: string; fullName: string; maxDiscountPercent: number; isActive: boolean };
}) {
  const { state, formAction, pending, e, v } = useFormAction(updateCashierAction);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="cashierId" value={cashier.id} />
      <Messages state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="fullName" label="Full name" error={e.fullName}>
          <Input
            {...fieldAria("fullName", e.fullName)}
            defaultValue={v.fullName ?? cashier.fullName}
          />
        </Field>
        <Field id="maxDiscountPercent" label="Max discount (%)" error={e.maxDiscountPercent}>
          <Input
            {...fieldAria("maxDiscountPercent", e.maxDiscountPercent)}
            type="number"
            min={0}
            max={100}
            step="0.5"
            defaultValue={v.maxDiscountPercent ?? String(cashier.maxDiscountPercent)}
          />
        </Field>
      </div>
      <Switch
        name="isActive"
        defaultChecked={cashier.isActive}
        label="Active"
        description="Switch off to block this cashier from signing in. Their sales are kept."
        className="rounded-lg border border-slate-200 p-3"
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ cashierId }: { cashierId: string }) {
  const { state, formAction, pending, e } = useFormAction(resetCashierPasswordAction);
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="cashierId" value={cashierId} />
      <Messages state={state} />
      <Field
        id="password"
        label="New password"
        error={e.password}
        hint="At least 8 characters, a letter and a number"
      >
        <Input {...fieldAria("password", e.password)} type="password" autoComplete="new-password" />
      </Field>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
export function CustomerForm({
  customer,
}: {
  customer?: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    notes: string | null;
  };
}) {
  const { state, formAction, pending, e, v } = useFormAction(
    customer ? updateCustomerAction : createCustomerAction,
  );
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {customer ? <input type="hidden" name="customerId" value={customer.id} /> : null}
      <Messages state={state} />
      <div className={customer ? "grid gap-4 sm:grid-cols-3" : "grid gap-4"}>
        <Field id="name" label="Name" error={e.name}>
          <Input {...fieldAria("name", e.name)} defaultValue={v.name ?? customer?.name} />
        </Field>
        <Field id="phone" label="Phone (optional)" error={e.phone}>
          <Input
            {...fieldAria("phone", e.phone)}
            type="tel"
            defaultValue={v.phone ?? customer?.phone ?? ""}
          />
        </Field>
        <Field id="email" label="Email (optional)" error={e.email}>
          <Input
            {...fieldAria("email", e.email)}
            type="email"
            defaultValue={v.email ?? customer?.email ?? ""}
          />
        </Field>
      </div>
      <Field id="notes" label="Notes (optional)" error={e.notes}>
        <Input {...fieldAria("notes", e.notes)} defaultValue={v.notes ?? customer?.notes ?? ""} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : customer ? "Save customer" : "Add customer"}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Sales
// ---------------------------------------------------------------------------
export function VoidSaleForm({ saleId, receiptNumber }: { saleId: string; receiptNumber: string }) {
  const { state, formAction, pending, e } = useFormAction(voidSaleAction);
  const [open, setOpen] = useState(false);
  // Re-open the modal when the server returns a validation error.
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.error || state.fieldErrors) setOpen(true);
  }
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;

  return (
    <>
      <p className="text-sm text-slate-600">
        Voiding cancels the sale: it is removed from revenue and reports, and its items go back into
        stock. The receipt stays in the history, marked as voided.
      </p>
      <Button variant="danger-outline" className="mt-3" onClick={() => setOpen(true)}>
        <Ban className="size-4" aria-hidden /> Void sale…
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        tone="danger"
        title={`Void receipt ${receiptNumber}?`}
        description="The sale is removed from revenue and reports, and its items go back into stock. This cannot be undone."
      >
        <form action={formAction} className="space-y-4" noValidate>
          <input type="hidden" name="saleId" value={saleId} />
          {state.error ? <Alert tone="error">{state.error}</Alert> : null}
          <Field
            id="reason"
            label="Reason"
            error={e.reason}
            hint="Recorded with the sale and in the activity log"
          >
            <Input
              {...fieldAria("reason", e.reason)}
              placeholder="e.g. Customer returned the items"
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={pending}>
              {pending ? "Voiding…" : "Void sale"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export function SettingsForm({
  shop,
}: {
  shop: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    taxRate: number;
    receiptFooter: string | null;
    allowNegativeStock: boolean;
    receiptPrefix: string;
  };
}) {
  const { state, formAction, pending, e, v } = useFormAction(updateSettingsAction);
  return (
    <form action={formAction} className="space-y-6" noValidate>
      <Messages state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Shop name" error={e.name} hint="Printed on receipts">
          <Input {...fieldAria("name", e.name)} defaultValue={v.name ?? shop.name} />
        </Field>
        <Field id="email" label="Email" error={e.email}>
          <Input
            {...fieldAria("email", e.email)}
            type="email"
            defaultValue={v.email ?? shop.email ?? ""}
          />
        </Field>
        <Field id="phone" label="Phone" error={e.phone}>
          <Input {...fieldAria("phone", e.phone)} defaultValue={v.phone ?? shop.phone ?? ""} />
        </Field>
        <Field id="address" label="Address" error={e.address}>
          <Input
            {...fieldAria("address", e.address)}
            defaultValue={v.address ?? shop.address ?? ""}
          />
        </Field>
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
        <Field
          id="taxRate"
          label="Default tax rate (%)"
          error={e.taxRate}
          hint="Used when a product has no own rate"
        >
          <Input
            {...fieldAria("taxRate", e.taxRate)}
            type="number"
            min={0}
            max={100}
            step="0.01"
            defaultValue={v.taxRate ?? String(shop.taxRate)}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field
            id="receiptFooter"
            label="Receipt footer"
            error={e.receiptFooter}
            hint={`Receipts are numbered ${shop.receiptPrefix}-000001, … (set by the platform)`}
          >
            <Input
              {...fieldAria("receiptFooter", e.receiptFooter)}
              defaultValue={v.receiptFooter ?? shop.receiptFooter ?? ""}
              placeholder="e.g. Thank you for shopping with us!"
            />
          </Field>
        </div>
      </div>
      <Switch
        name="allowNegativeStock"
        defaultChecked={shop.allowNegativeStock}
        label="Allow selling when the system shows no stock"
        description="Useful if stock counts are not always up to date. Stock can then go below zero."
        className="rounded-lg border border-slate-200 p-4"
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
