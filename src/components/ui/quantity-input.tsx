"use client";

import { Minus, Plus } from "lucide-react";

export function QuantityInput({
  value,
  max,
  onChange,
  label,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}) {
  const button = "flex size-10 items-center justify-center hover:text-navy-700 disabled:opacity-35";
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center rounded-lg border border-line bg-white"
    >
      <button
        type="button"
        aria-label="One less"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={button}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <output className="w-8 text-center font-semibold tabular-nums">{value}</output>
      <button
        type="button"
        aria-label="One more"
        disabled={value >= Math.min(max, 100)}
        onClick={() => onChange(value + 1)}
        className={button}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}
