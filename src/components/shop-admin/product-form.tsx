"use client";

import { Banknote, Boxes, Info, Package } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { createProductAction, updateProductAction } from "@/actions/shop-admin/catalog";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, fieldAria, selectClass } from "@/components/ui/field";
import { FormSection } from "@/components/ui/form-section";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils/cn";
import { CURRENCY, formatMoney } from "@/lib/utils/format";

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

/**
 * Barcode scanners press Enter after each scan. In the code fields, Enter moves
 * to the next field instead of submitting a half-filled form.
 */
function enterMovesTo(nextId: string) {
  return (ev: React.KeyboardEvent<HTMLInputElement>) => {
    if (ev.key !== "Enter") return;
    ev.preventDefault();
    document.getElementById(nextId)?.focus();
  };
}

export function ProductForm({
  initial,
  categories,
  shopTaxRate,
}: {
  initial: ProductFormValues;
  categories: { id: string; name: string }[];
  shopTaxRate: number;
}) {
  const isNew = !initial.id;
  const [state, action, pending] = useActionState<FormState, FormData>(
    isNew ? createProductAction : updateProductAction,
    {},
  );
  const v = { ...initial, ...(state.values ?? {}) } as Record<string, string | boolean>;
  const e = state.fieldErrors ?? {};

  // Live preview values.
  const [name, setName] = useState(String(v.name ?? ""));
  const [sell, setSell] = useState(String(v.sellPrice ?? ""));
  const [cost, setCost] = useState(String(v.costPrice ?? ""));
  const [trackStock, setTrackStock] = useState(Boolean(initial.trackStock));
  const [active, setActive] = useState(Boolean(initial.isActive));
  const sellN = Number(sell);
  const costN = Number(cost);
  const margin = sellN > 0 && cost !== "" ? ((sellN - costN) / sellN) * 100 : null;
  const money = (n: number) => (Number.isFinite(n) ? formatMoney(n) : "—");
  const marginTone =
    margin === null
      ? "bg-slate-300"
      : margin >= 30
        ? "bg-emerald-500"
        : margin >= 10
          ? "bg-amber-500"
          : "bg-rose-500";

  return (
    <form action={action} noValidate className="grid gap-6 lg:grid-cols-3">
      {initial.id ? <input type="hidden" name="productId" value={initial.id} /> : null}

      <div className="space-y-6 lg:col-span-2">
        {state.ok ? <Alert tone="success">{state.message}</Alert> : null}
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}

        <FormSection
          icon={Package}
          title="Product details"
          description="How the product appears at the till."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field id="name" label="Product name" error={e.name}>
                <Input
                  {...fieldAria("name", e.name)}
                  value={name}
                  onChange={(ev) => setName(ev.target.value)}
                  placeholder="e.g. Whole Milk 1L"
                  required
                />
              </Field>
            </div>
            <Field id="sku" label="SKU (optional)" error={e.sku} hint="Your own product code">
              <Input
                {...fieldAria("sku", e.sku)}
                defaultValue={String(v.sku)}
                onKeyDown={enterMovesTo("barcode")}
              />
            </Field>
            <Field
              id="barcode"
              label="Barcode (optional)"
              error={e.barcode}
              hint="Scan it here or type the number under the bars"
            >
              <Input
                {...fieldAria("barcode", e.barcode)}
                defaultValue={String(v.barcode)}
                inputMode="numeric"
                onKeyDown={enterMovesTo("categoryId")}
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
        </FormSection>

        <FormSection
          icon={Banknote}
          title={`Pricing (${CURRENCY})`}
          description="The cost price is only visible to you, never to cashiers."
        >
          <div className="grid gap-4 sm:grid-cols-3">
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
            <Field id="costPrice" label="Cost price" error={e.costPrice} hint="What you pay">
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
          </div>
        </FormSection>

        <FormSection icon={Boxes} title="Stock">
          <div className="space-y-4">
            <Switch
              name="trackStock"
              defaultChecked={Boolean(initial.trackStock)}
              onChange={(ev) => setTrackStock(ev.target.checked)}
              label="Track stock"
              description="Turn off for services and items you never count."
            />
            {trackStock ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="lowStockThreshold"
                  label="Low-stock alert at"
                  error={e.lowStockThreshold}
                >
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
                  <p className="flex items-start gap-2 self-end rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
                    <Info className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                    <span>
                      Change stock in{" "}
                      <Link
                        href={`/shop/inventory?product=${initial.id}`}
                        className="text-brand-600 font-medium hover:underline"
                      >
                        Inventory
                      </Link>{" "}
                      so every change is recorded.
                    </span>
                  </p>
                )}
              </div>
            ) : (
              <input type="hidden" name="lowStockThreshold" value="0" />
            )}
          </div>
        </FormSection>
      </div>

      {/* Live summary */}
      <aside className="lg:sticky lg:top-8 lg:self-start">
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Summary</p>
          <div className="mt-4 flex items-center gap-3">
            <Avatar name={name || "New product"} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{name || "New product"}</p>
              <p className="text-brand-700 text-lg font-semibold tabular-nums">
                {sell ? money(sellN) : "—"}
              </p>
            </div>
          </div>

          <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Cost</dt>
              <dd className="text-slate-900 tabular-nums">{cost ? money(costN) : "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Profit per unit</dt>
              <dd className="text-slate-900 tabular-nums">
                {sell && cost ? money(sellN - costN) : "—"}
              </dd>
            </div>
            <div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Margin</dt>
                <dd
                  className={cn(
                    "font-semibold tabular-nums",
                    margin !== null && margin < 0 ? "text-rose-600" : "text-slate-900",
                  )}
                >
                  {margin === null ? "—" : `${margin.toFixed(1)}%`}
                </dd>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-slate-100" aria-hidden>
                <div
                  className={cn("h-1.5 rounded-full", marginTone)}
                  style={{ width: `${Math.max(0, Math.min(margin ?? 0, 100))}%` }}
                />
              </div>
            </div>
          </dl>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <Switch
              name="isActive"
              defaultChecked={Boolean(initial.isActive)}
              onChange={(ev) => setActive(ev.target.checked)}
              label="Available for sale"
              description="Inactive products are hidden from the till."
            />
            <div className="mt-2">
              {active ? (
                <Badge tone="success" dot>
                  On sale
                </Badge>
              ) : (
                <Badge dot>Hidden from the till</Badge>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Saving…" : isNew ? "Create product" : "Save changes"}
            </Button>
            <Link
              href="/shop/products"
              className="rounded-lg py-2 text-center text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              {isNew ? "Cancel" : "Back to products"}
            </Link>
          </div>
        </div>
      </aside>
    </form>
  );
}
