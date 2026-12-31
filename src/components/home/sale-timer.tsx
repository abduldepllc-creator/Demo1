"use client";

import { useEffect, useState } from "react";

/** Counts down to the end of the sale that is set in the admin settings. */
export function SaleTimer({ endsAt }: { endsAt: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.floor((Date.parse(endsAt) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  if (left === 0) return null;
  const seconds = left ?? 0;
  const parts = [
    { label: "days", value: Math.floor(seconds / 86_400) },
    { label: "hours", value: Math.floor(seconds / 3600) % 24 },
    { label: "min", value: Math.floor(seconds / 60) % 60 },
    { label: "sec", value: seconds % 60 },
  ];
  return (
    <div role="timer" aria-live="off" className="flex items-center gap-3">
      <span className="font-semibold">Ends in</span>
      <span className={`flex gap-1.5 transition-opacity ${left === null ? "opacity-0" : ""}`}>
        {parts.map(({ label, value }) => (
          <span
            key={label}
            className="flex w-14 -skew-x-6 flex-col items-center rounded-md bg-white py-1 text-navy-950"
          >
            <span className="font-display text-2xl leading-tight font-semibold tabular-nums">
              {String(value).padStart(2, "0")}
            </span>
            <span className="text-xs text-muted">{label}</span>
          </span>
        ))}
      </span>
    </div>
  );
}
