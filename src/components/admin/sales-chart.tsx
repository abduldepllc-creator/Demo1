"use client";

import { useState } from "react";
import { formatDay } from "@/lib/admin-utils";
import { formatPrice } from "@/lib/utils";
import type { Dashboard } from "@/types/admin";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** A round number at or above the highest day, so the lines have tidy labels. */
function niceMax(value: number) {
  if (value <= 0) return 1000;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 10].map((step) => step * power).find((step) => step >= value)!;
}

/** One bar for each day. Losses go below the line. */
export function SalesChart({ days, label = "Sales" }: { days: Dashboard["daily"]; label?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...days.map((d) => d.total));
  const lowest = Math.min(...days.map((d) => d.total));
  const max = highest <= 0 && lowest < 0 ? 0 : niceMax(highest);
  const min = lowest < 0 ? -niceMax(-lowest) : 0;
  const range = max - min;
  const lines = min < 0 ? [...new Set([max, max / 2, 0, min / 2, min])] : [1, 0.75, 0.5, 0.25, 0].map((p) => p * max);
  const labelEvery = Math.ceil(days.length / 5);
  const current = active === null ? null : days[active];
  return (
    <div className="p-5">
      <div
        className="relative h-64 pl-12"
        role="img"
        aria-label={`${label} per day for the last ${days.length} days. The table below has every number.`}
        onPointerLeave={() => setActive(null)}
      >
        {lines.map((line) => (
          <div
            key={line}
            className={`absolute right-0 left-12 border-t ${line ? "border-line/70" : "border-muted/50"}`}
            style={{ top: `${((max - line) / range) * 100}%` }}
          >
            <span className="absolute -left-12 w-10 -translate-y-1/2 text-right text-xs text-muted tabular-nums">
              {compact.format(line)}
            </span>
          </div>
        ))}
        <div className="relative flex h-full items-end">
          {days.map((d, index) => (
            <div
              key={d.day}
              onPointerEnter={() => setActive(index)}
              onPointerDown={() => setActive(index)}
              className="relative h-full min-w-0 flex-1"
            >
              <div
                className={`absolute inset-x-px mx-auto max-w-6 transition-colors ${d.total < 0 ? "rounded-b-[4px]" : "rounded-t-[4px]"} ${active === index ? "bg-orange-500" : d.total < 0 ? "bg-danger" : "bg-navy-700"}`}
                style={{
                  height: d.total ? `max(3px, ${(Math.abs(d.total) / range) * 100}%)` : 0,
                  ...(d.total < 0 ? { top: `${(max / range) * 100}%` } : { bottom: `${(-min / range) * 100}%` }),
                }}
              />
            </div>
          ))}
        </div>
        {current && active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-lg bg-navy-950 px-3 py-2 text-sm whitespace-nowrap text-white shadow-lg"
            style={{
              left: `calc(3rem + (100% - 3rem) * ${(active + 0.5) / days.length})`,
              transform: `translateX(${active < days.length / 4 ? "0" : active > (days.length * 3) / 4 ? "-100%" : "-50%"})`,
            }}
          >
            <p className="font-bold">{formatPrice(current.total)}</p>
            <p className="text-white/80">
              {formatDay(current.day)}, {current.orders} {current.orders === 1 ? "order" : "orders"}
            </p>
          </div>
        )}
      </div>
      <div aria-hidden className="mt-2 flex pl-12 text-xs text-muted">
        {days.map((d, index) => (
          <span key={d.day} className="relative h-4 min-w-0 flex-1">
            {index % labelEvery === 0 && (
              <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{formatDay(d.day)}</span>
            )}
          </span>
        ))}
      </div>
      <details className="accordion mt-4">
        <summary className="link inline-block py-2 text-sm">Show as table</summary>
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-left text-muted">
              <tr>
                <th className="py-2">Day</th>
                <th className="py-2 text-right">Orders</th>
                <th className="py-2 text-right">{label}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {days.toReversed().map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="py-2">{formatDay(d.day)}</td>
                  <td className="py-2 text-right">{d.orders}</td>
                  <td className="py-2 text-right">{formatPrice(d.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
