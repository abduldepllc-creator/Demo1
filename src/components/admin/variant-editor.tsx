"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { formatOptions } from "@/lib/utils";
import type { ProductOptions } from "@/types";
import { toNumber } from "./fields";

export type Variant = {
  key: string;
  id: string | null;
  sku: string;
  options: ProductOptions;
  price: number | null;
  cost: number | null;
  stock: number | null;
  stock_was: number | null;
};

let counter = 0;
export const newVariant = (options: ProductOptions = {}): Variant => ({
  key: `new-${counter++}`,
  id: null,
  sku: "",
  options,
  price: null,
  cost: null,
  stock: 0,
  stock_was: null,
});

const same = (a: ProductOptions, b: ProductOptions) =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([name, value]) => b[name] === value);

const without = (options: ProductOptions, name: string) =>
  Object.fromEntries(Object.entries(options).filter(([key]) => key !== name));

/** Keeps the first of several variants with equal options. */
const unique = (variants: Variant[]) =>
  variants.filter((v, index) => variants.findIndex((other) => same(other.options, v.options)) === index);

const split = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean),
  ),
];

/** Options such as size and colour, and one line of price and stock for each mix. */
export function VariantEditor({
  variants,
  onChange,
}: {
  variants: Variant[];
  onChange: (variants: Variant[]) => void;
}) {
  const [name, setName] = useState("");
  const [values, setValues] = useState("");
  const [extra, setExtra] = useState<Record<string, string>>({});
  const names = [...new Set(variants.flatMap((v) => Object.keys(v.options)))];

  function addOption() {
    const list = split(values);
    const title = name.trim();
    if (!title || !list.length || names.includes(title)) return;
    onChange(
      variants.flatMap((variant) =>
        list.map((value, index) => {
          const options = { ...variant.options, [title]: value };
          // The first value keeps the existing variant and its stock.
          return index === 0 ? { ...variant, options } : { ...newVariant(options), price: variant.price, cost: variant.cost };
        }),
      ),
    );
    setName("");
    setValues("");
  }

  function addValues(option: string) {
    const list = split(extra[option] ?? "");
    if (!list.length) return;
    const others = unique(variants.map((v) => newVariant(without(v.options, option))));
    const added = list.flatMap((value) =>
      others.map((other) => newVariant({ ...other.options, [option]: value })),
    );
    onChange(unique([...variants, ...added]));
    setExtra({ ...extra, [option]: "" });
  }

  function removeValue(option: string, value: string) {
    const rest = variants.filter((v) => v.options[option] !== value);
    onChange(
      rest.length ? rest : unique(variants.map((v) => ({ ...v, options: without(v.options, option) }))),
    );
  }

  const update = (key: string, change: Partial<Variant>) =>
    onChange(variants.map((v) => (v.key === key ? { ...v, ...change } : v)));

  return (
    <div className="space-y-5 p-5 pt-2">
      {names.map((option) => (
        <div key={option}>
          <p className="mb-1.5 flex items-center gap-2 font-medium">
            {option}
            <button
              type="button"
              onClick={() =>
                onChange(unique(variants.map((v) => ({ ...v, options: without(v.options, option) }))))
              }
              className="text-sm font-normal text-danger hover:underline"
            >
              Remove option
            </button>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {[...new Set(variants.map((v) => v.options[option]).filter(Boolean))].map((value) => (
              <span
                key={value}
                className="flex min-h-11 items-center rounded-lg bg-surface pl-3.5 font-medium"
              >
                {value}
                <button
                  type="button"
                  aria-label={`Remove ${option} ${value}`}
                  onClick={() => removeValue(option, value)}
                  className="flex size-11 items-center justify-center text-muted hover:text-danger"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </span>
            ))}
            <input
              aria-label={`Add values to ${option}`}
              placeholder="Add, then Enter"
              value={extra[option] ?? ""}
              onChange={(event) => setExtra({ ...extra, [option]: event.target.value })}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                addValues(option);
              }}
              onBlur={() => addValues(option)}
              className="field w-40"
            />
          </div>
        </div>
      ))}

      {names.length < 3 && (
        <div className="rounded-xl bg-surface p-4">
          <p className="font-medium">
            {names.length
              ? "Add another option"
              : "Does this product come in sizes, colours or other choices?"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              aria-label="Option name"
              placeholder="Size"
              list="option-names"
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field flex-1 basis-32"
            />
            <datalist id="option-names">
              {["Size", "Color", "Material", "Pack"].map((suggestion) => (
                <option key={suggestion} value={suggestion} />
              ))}
            </datalist>
            <input
              aria-label="Option values, separated by commas"
              placeholder="Small, Medium, Large"
              value={values}
              onChange={(event) => setValues(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                addOption();
              }}
              className="field flex-3 basis-56"
            />
            <button
              type="button"
              onClick={addOption}
              disabled={!name.trim() || !values.trim()}
              className="btn btn-dark"
            >
              <Plus aria-hidden className="size-4" />
              Add option
            </button>
          </div>
        </div>
      )}

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-145 text-left">
          <thead className="text-sm text-muted">
            <tr>
              {names.length > 0 && <th className="py-2 pr-3 font-semibold">Variant</th>}
              <th className="py-2 pr-3 font-semibold">Stock</th>
              <th className="py-2 pr-3 font-semibold">SKU</th>
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Own price (Rs.)</th>
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Own cost (Rs.)</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {variants.map((variant) => {
              const label = formatOptions(variant.options) || "this product";
              return (
                <tr key={variant.key} className="border-t border-line">
                  {names.length > 0 && (
                    <td className="py-2 pr-3 font-medium">{Object.values(variant.options).join(" / ")}</td>
                  )}
                  <td className="w-28 py-2 pr-3">
                    <input
                      aria-label={`Stock of ${label}`}
                      inputMode="numeric"
                      value={variant.stock ?? ""}
                      onChange={(event) => update(variant.key, { stock: toNumber(event.target.value) })}
                      className="field"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      aria-label={`SKU of ${label}`}
                      placeholder="Optional"
                      maxLength={60}
                      value={variant.sku}
                      onChange={(event) => update(variant.key, { sku: event.target.value })}
                      className="field min-w-28"
                    />
                  </td>
                  <td className="w-32 py-2 pr-3">
                    <input
                      aria-label={`Price of ${label}`}
                      inputMode="numeric"
                      placeholder="Same"
                      value={variant.price ?? ""}
                      onChange={(event) => update(variant.key, { price: toNumber(event.target.value) })}
                      className="field"
                    />
                  </td>
                  <td className="w-32 py-2 pr-3">
                    <input
                      aria-label={`Cost of ${label}`}
                      inputMode="numeric"
                      placeholder="Same"
                      value={variant.cost ?? ""}
                      onChange={(event) => update(variant.key, { cost: toNumber(event.target.value) })}
                      className="field"
                    />
                  </td>
                  <td className="w-11">
                    {variants.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove ${label}`}
                        onClick={() => onChange(variants.filter((v) => v.key !== variant.key))}
                        className="icon-btn text-danger"
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
