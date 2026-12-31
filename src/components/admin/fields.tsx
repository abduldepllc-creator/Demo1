"use client";

import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { FormField } from "@/components/ui/form-field";
import { uploadImage } from "@/lib/upload-image";

/** Inputs for the admin forms, described by data so every form looks alike. */

export type Values = Record<string, string | number | boolean | null>;

export type Field = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select" | "toggle" | "datetime" | "image";
  options?: { value: string; label: string }[];
  hint?: string;
  optional?: boolean;
  /** Two of these share a row on wider screens. */
  half?: boolean;
  prefix?: string;
  show?: (values: Values) => boolean;
};

// Dates are shown and entered in Pakistan time (UTC+5, no summer time).
const toLocal = (iso: string) => new Date(Date.parse(iso) + 5 * 3_600_000).toISOString().slice(0, 16);

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
  hideLabel,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
  hideLabel?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={hideLabel ? label : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-3 text-left font-medium disabled:opacity-50"
    >
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${checked ? "bg-success" : "bg-muted/40"}`}
      >
        <span
          className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-200 ${checked ? "translate-x-5" : ""}`}
        />
      </span>
      {!hideLabel && label}
    </button>
  );
}

export function ImageField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  error?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const message = problem || error;

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setProblem("");
    try {
      onChange(await uploadImage(file));
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <div>
      <p className="mb-1.5 font-medium">
        {label} <span className="font-normal text-muted">(optional)</span>
      </p>
      <div className="flex items-center gap-3">
        <label
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void upload(event.dataTransfer.files[0]);
          }}
          className="relative flex h-32 w-44 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border-2 border-dashed border-line bg-surface text-sm font-medium text-muted transition-colors focus-within:border-navy-700 hover:border-navy-700 hover:text-navy-700"
        >
          {busy ? (
            <LoaderCircle aria-hidden className="size-6 animate-spin" />
          ) : value ? (
            <Image src={value} alt="Chosen image" fill sizes="180px" className="object-contain p-1" />
          ) : (
            <>
              <ImagePlus aria-hidden className="size-6" />
              Choose or drop image
            </>
          )}
          <input
            type="file"
            aria-label={label}
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            disabled={busy}
            onChange={(event) => {
              void upload(event.target.files?.[0]);
              event.target.value = "";
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        {value && !busy && (
          <button type="button" onClick={() => onChange(null)} className="btn btn-outline px-3">
            <Trash2 aria-hidden className="size-4" />
            Remove
          </button>
        )}
      </div>
      {message && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {message}
        </p>
      )}
    </div>
  );
}

export function Fields({
  fields,
  values,
  errors,
  onChange,
}: {
  fields: Field[];
  values: Values;
  errors: Record<string, string>;
  onChange: (name: string, value: Values[string]) => void;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {fields.map((field) => {
        if (field.show && !field.show(values)) return null;
        const { name, label, type = "text", hint, optional, prefix } = field;
        const value = values[name];
        const error = errors[name];
        const span = field.half ? "" : "sm:col-span-2";
        if (type === "toggle") {
          return (
            <div key={name} className={span}>
              <Toggle checked={value === true} onChange={(next) => onChange(name, next)} label={label} />
              {hint && <p className="text-sm text-muted">{hint}</p>}
              {error && <p className="text-sm text-danger">{error}</p>}
            </div>
          );
        }
        if (type === "image") {
          return (
            <div key={name} className={span}>
              <ImageField
                label={label}
                value={(value as string) || null}
                onChange={(url) => onChange(name, url)}
                error={error}
              />
            </div>
          );
        }
        return (
          <FormField
            key={name}
            label={label}
            name={name}
            optional={optional}
            hint={hint}
            error={error}
            className={span}
          >
            {(props) => {
              if (type === "textarea") {
                return (
                  <textarea
                    {...props}
                    rows={4}
                    value={String(value ?? "")}
                    onChange={(event) => onChange(name, event.target.value)}
                  />
                );
              }
              if (type === "select") {
                return (
                  <select
                    {...props}
                    value={String(value ?? "")}
                    onChange={(event) => onChange(name, event.target.value || null)}
                  >
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                );
              }
              if (type === "datetime") {
                return (
                  <input
                    {...props}
                    type="datetime-local"
                    defaultValue={value ? toLocal(String(value)) : ""}
                    onChange={(event) =>
                      onChange(name, event.target.value ? `${event.target.value}:00+05:00` : null)
                    }
                  />
                );
              }
              const input = (
                <input
                  {...props}
                  type="text"
                  inputMode={type === "number" ? "numeric" : undefined}
                  value={String(value ?? "")}
                  onChange={(event) =>
                    onChange(name, type === "number" ? toNumber(event.target.value) : event.target.value)
                  }
                  className={prefix ? "field pl-11" : "field"}
                />
              );
              return prefix ? (
                <span className="relative block">
                  <span aria-hidden className="absolute top-2.5 left-3.5 text-muted">
                    {prefix}
                  </span>
                  {input}
                </span>
              ) : (
                input
              );
            }}
          </FormField>
        );
      })}
    </div>
  );
}

/** Digits only, so commas and spaces do no harm. Empty means "nothing". */
export function toNumber(text: string) {
  const digits = text.replace(/\D/g, "").slice(0, 9);
  return digits === "" ? null : Number(digits);
}
