import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RANGE_PRESETS, type DateRange } from "@/lib/shop/reports";
import { cn } from "@/lib/utils/cn";

/** Preset links + custom from/to dates. Plain links and a GET form: no JavaScript needed. */
export function RangePicker({
  basePath,
  range,
  extra = {},
}: {
  basePath: string;
  range: DateRange;
  /** Other query params to keep (e.g. filters). */
  extra?: Record<string, string>;
}) {
  const href = (preset: string) =>
    `${basePath}?${new URLSearchParams({ ...extra, range: preset })}`;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div
        className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1"
        role="group"
        aria-label="Date range"
      >
        {Object.entries(RANGE_PRESETS).map(([key, label]) => (
          <Link
            key={key}
            href={href(key)}
            aria-current={range.preset === key ? "true" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              range.preset === key
                ? "text-brand-700 bg-white shadow-sm"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            {label}
          </Link>
        ))}
      </div>
      <form action={basePath} className="flex flex-wrap items-end gap-2">
        {Object.entries(extra).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <label className="text-sm text-slate-600">
          From
          <Input type="date" name="from" defaultValue={range.fromKey} className="mt-1 h-9 w-40" />
        </label>
        <label className="text-sm text-slate-600">
          To
          <Input type="date" name="to" defaultValue={range.toKey} className="mt-1 h-9 w-40" />
        </label>
        <Button
          type="submit"
          size="sm"
          variant={range.preset === "custom" ? "primary" : "secondary"}
          className="h-9"
        >
          Apply
        </Button>
      </form>
    </div>
  );
}
