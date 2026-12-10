import { formatMoney } from "@/lib/utils/format";
import type { DayRow } from "@/lib/shop/reports";

/**
 * Column chart of net sales per day (no chart library). Each column has a
 * screen-reader label; values also show on hover.
 */
export function DayBars({ days }: { days: DayRow[] }) {
  const max = Math.max(...days.map((d) => d.netSales), 0);
  const fmt = (day: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", opts).format(new Date(`${day}T12:00:00`));
  // With many days, label only some columns so the axis stays readable.
  const labelEvery = days.length <= 14 ? 1 : Math.ceil(days.length / 10);
  const total = days.reduce((s, d) => s + d.netSales, 0);
  const best = days.reduce<DayRow | null>((b, d) => (!b || d.netSales > b.netSales ? d : b), null);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-x-8 gap-y-1 text-sm">
        <p className="text-slate-500">
          Total <span className="font-semibold text-slate-900">{formatMoney(total)}</span>
        </p>
        {best && best.netSales > 0 ? (
          <p className="text-slate-500">
            Best day{" "}
            <span className="font-semibold text-slate-900">
              {fmt(best.day, { weekday: "short", month: "short", day: "numeric" })}
            </span>
          </p>
        ) : null}
      </div>
      <ul className="flex h-48 items-end gap-1.5 sm:gap-2" aria-label="Net sales per day">
        {days.map((d, i) => {
          const pct = max > 0 ? Math.max((d.netSales / max) * 100, d.netSales > 0 ? 3 : 0) : 0;
          const title = `${fmt(d.day, { weekday: "short", month: "short", day: "numeric" })}: ${formatMoney(d.netSales)} · ${d.salesCount} sales`;
          return (
            <li
              key={d.day}
              className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              title={title}
            >
              <span className="sr-only">{title}</span>
              <div className="relative flex flex-1 items-end">
                <div
                  className="from-brand-600 to-brand-400 w-full rounded-t-md bg-linear-to-t transition-opacity group-hover:opacity-80"
                  style={{ height: `${pct}%`, minHeight: d.netSales > 0 ? 4 : 0 }}
                  aria-hidden
                />
                {d.netSales === 0 ? (
                  <div
                    className="absolute inset-x-0 bottom-0 h-1 rounded-full bg-slate-100"
                    aria-hidden
                  />
                ) : null}
              </div>
              <span
                className="mt-2 block truncate text-center text-[11px] text-slate-400"
                aria-hidden
              >
                {i % labelEvery === 0
                  ? fmt(
                      d.day,
                      days.length <= 7 ? { weekday: "short" } : { day: "numeric", month: "short" },
                    )
                  : " "}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
