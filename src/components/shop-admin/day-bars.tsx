import { formatMoney } from "@/lib/utils/format";
import type { DayRow } from "@/lib/shop/reports";

/** Simple accessible bar chart of net sales per day (no chart library needed). */
export function DayBars({ days, currency }: { days: DayRow[]; currency: string }) {
  const max = Math.max(...days.map((d) => d.netSales), 0);
  const label = (day: string) =>
    new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric" }).format(
      new Date(`${day}T12:00:00`),
    );

  return (
    <ul className="space-y-2" aria-label="Net sales per day">
      {days.map((d) => (
        <li key={d.day} className="grid grid-cols-[4.5rem_1fr_7rem] items-center gap-3 text-sm">
          <span className="text-slate-500">{label(d.day)}</span>
          <span className="h-3 rounded-full bg-slate-100" aria-hidden>
            <span
              className="block h-3 rounded-full bg-slate-800"
              style={{
                width:
                  max > 0 ? `${Math.max((d.netSales / max) * 100, d.netSales > 0 ? 2 : 0)}%` : 0,
              }}
            />
          </span>
          <span className="text-right text-slate-900 tabular-nums">
            {formatMoney(d.netSales, currency)}
            <span className="block text-xs text-slate-500">{d.salesCount} sales</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
