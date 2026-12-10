import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

/** Shared look for text inputs and selects. */
export const controlClass = cn(
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-xs",
  "placeholder:text-slate-400",
  "transition-colors focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none",
  "aria-invalid:border-rose-500 aria-invalid:ring-rose-500/15",
  "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60",
);

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(controlClass, className)} {...props} />;
}
