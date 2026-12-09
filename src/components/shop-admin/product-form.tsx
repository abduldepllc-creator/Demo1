"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createProductAction, updateProductAction } from "@/actions/shop-admin/catalog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria, selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/forms";

export type ProductFormValues = {
  id?: string;
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  unit: string;
  sellPrice: string;
  costPrice: string;
  taxRate: string;
  lowStockThreshold: string;
  trackStock: boolean;
  isActive: boolean;
};

export const EMPTY_PRODUCT: ProductFormValues = {
  name: "",
  sku: "",
  barcode: "",
  categoryId: "",
  unit: "pcs",
  sellPrice: "",
  costPrice: "",
  taxRate: "",
  lowStockThreshold: "0",
  trackStock: true,
  isActive: true,
};

const UNITS = ["pcs", "kg", "g", "l", "ml", "m", "box", "pack", "job"];

export function ProductForm({
  initial,
  categories,
  currency,
  shopTaxRate,
}: {
  initial: ProductFormValues;
  categories: { id: string; name: string }[];
  currency: string;
  shopTaxRate: number;
}) {
  const isNew = !initial.id;
  const [state, action, pending] = useActionState<FormState, FormData>(
    isNew ? createProductAction : updateProductAction,
    {},
  );
  const v = { ...initial, ...(state.values ?? {}) } as Record<string, string | boolean>;
  const e = state.fieldErrors ?? {};

  // Live margin preview.
  const [sell, setSell] = useState(String(v.sellPrice ?? ""));
  const [cost, setCost] = useState(String(v.costPrice ?? ""));
  const sellN = Number(sell);
  const costN = Number(cost);
  const margin = sellN > 0 && cost !== "" ? ((sellN - costN) / sellN) * 100 : null;

  const [trackStock, setTrackStock] = useState(Boolean(initial.trackStock));

  return (
    <form action={action} className="space-y-6" noValidate>
      {initial.id ? <input type="hidden" name="productId" value={initial.id} /> : null}
      {state.ok ? <Alert tone="info">{state.message}</Alert> : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field id="name" label="Product name" error={e.name}>
            <Input {...fieldAria("name", e.name)} defaultValue={String(v.name)} required />
          </Field>
        </div>
        <Field id="sku" label="SKU (optional)" error={e.sku} hint="Your own product code">
          <Input {...fieldAria("sku", e.sku)} defaultValue={String(v.sku)} />
        </Field>
        <Field id="barcode" label="Barcode (optional)" error={e.barcode} hint="Scanned at the till">
          <Input
            {...fieldAria("barcode", e.barcode)}
            defaultValue={String(v.barcode)}
            inputMode="numeric"
          />
        </Field>
        <Field id="categoryId" label="Category" error={e.categoryId}>
          <select
            {...fieldAria("categoryId", e.categoryId)}
            className={selectClass}
            defaultValue={String(v.categoryId)}
          >
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="unit" label="Sold per" error={e.unit}>
          <select
            {...fieldAria("unit", e.unit)}
            className={selectClass}
            defaultValue={String(v.unit)}
          >
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className="grid gap-4 rounded-lg border border-slate-200 p-4 sm:grid-cols-3">
        <legend className="px-1 text-sm font-semibold text-slate-900">Pricing ({currency})</legend>
        <Field id="sellPrice" label="Selling price" error={e.sellPrice} hint="Before tax">
          <Input
            {...fieldAria("sellPrice", e.sellPrice)}
            type="number"
            min={0}
            step="0.01"
            value={sell}
            onChange={(ev) => setSell(ev.target.value)}
          />
        </Field>
        <Field
          id="costPrice"
          label="Cost price"
          error={e.costPrice}
          hint={margin === null ? "Never shown to cashiers" : `Margin ${margin.toFixed(1)}%`}
        >
          <Input
            {...fieldAria("costPrice", e.costPrice)}
            type="number"
            min={0}
            step="0.01"
            value={cost}
            onChange={(ev) => setCost(ev.target.value)}
          />
        </Field>
        <Field
          id="taxRate"
          label="Tax rate (%)"
          error={e.taxRate}
          hint={`Empty = shop default (${shopTaxRate}%)`}
        >
          <Input
            {...fieldAria("taxRate", e.taxRate)}
            type="number"
            min={0}
            max={100}
            step="0.01"
            defaultValue={String(v.taxRate)}
          />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 rounded-lg border border-slate-200 p-4 sm:grid-cols-3">
        <legend className="px-1 text-sm font-semibold text-slate-900">Stock</legend>
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-3">
          <input
            type="checkbox"
            name="trackStock"
            defaultChecked={Boolean(initial.trackStock)}
            onChange={(ev) => setTrackStock(ev.target.checked)}
            className="size-4 rounded border-slate-300"
          />
          Track stock for this product (untick for services)
        </label>
        {trackStock ? (
          <>
            <Field id="lowStockThreshold" label="Low-stock alert at" error={e.lowStockThreshold}>
              <Input
                {...fieldAria("lowStockThreshold", e.lowStockThreshold)}
                type="number"
                min={0}
                step="any"
                defaultValue={String(v.lowStockThreshold)}
              />
            </Field>
            {isNew ? (
              <Field
                id="openingStock"
                label="Opening stock (optional)"
                error={e.openingStock}
                hint="Recorded as a stock purchase"
              >
                <Input
                  {...fieldAria("openingStock", e.openingStock)}
                  type="number"
                  min={0}
                  step="any"
                  defaultValue={String(state.values?.openingStock ?? "")}
                />
              </Field>
            ) : (
              <p className="text-sm text-slate-500 sm:col-span-2">
                To change the stock level, use{" "}
                <Link href={`/shop/inventory?product=${initial.id}`} className="underline">
                  Inventory
                </Link>{" "}
                so every change is recorded.
              </p>
            )}
          </>
        ) : (
          <input type="hidden" name="lowStockThreshold" value="0" />
        )}
      </fieldset>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={Boolean(initial.isActive)}
          className="size-4 rounded border-slate-300"
        />
        Available for sale (inactive products are hidden from the till)
      </label>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-6">
        <Link href="/shop/products" className="text-sm text-slate-600 hover:underline">
          {isNew ? "Cancel" : "Back to products"}
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : isNew ? "Create product" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
