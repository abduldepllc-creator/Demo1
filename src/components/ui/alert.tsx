import { CheckCircle2, Info, TriangleAlert, XCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

const tones = {
  error: {
    box: "border-rose-200 bg-rose-50 text-rose-800",
    icon: XCircle,
    iconColor: "text-rose-500",
  },
  warning: {
    box: "border-amber-200 bg-amber-50 text-amber-900",
    icon: TriangleAlert,
    iconColor: "text-amber-500",
  },
  info: {
    box: "border-brand-200 bg-brand-50 text-brand-900",
    icon: Info,
    iconColor: "text-brand-500",
  },
  success: {
    box: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: CheckCircle2,
    iconColor: "text-emerald-500",
  },
} as const;

export function Alert({
  tone = "info",
  className,
  children,
  ...props
}: ComponentProps<"div"> & { tone?: keyof typeof tones }) {
  const { box, icon: Icon, iconColor } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm",
        box,
        className,
      )}
      {...props}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconColor)} aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
