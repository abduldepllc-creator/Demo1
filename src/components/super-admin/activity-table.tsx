import {
  Ban,
  CreditCard,
  History,
  KeyRound,
  Package,
  Pencil,
  PlayCircle,
  Plus,
  ReceiptText,
  Settings,
  Trash2,
  type LucideIcon,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { formatDateTime, humanizeAction } from "@/lib/utils/format";
import type { ActivityEntry } from "@/services/platform";
import type { Json } from "@/types/database";

/** Icon and colour for each kind of event. */
function styleFor(action: string): { icon: LucideIcon; color: string } {
  if (action === "shop.suspended" || action === "staff.deactivated")
    return { icon: Ban, color: "bg-amber-50 text-amber-600 ring-amber-100" };
  if (action.endsWith(".deleted") || action === "sale.voided")
    return {
      icon: action === "sale.voided" ? ReceiptText : Trash2,
      color: "bg-rose-50 text-rose-600 ring-rose-100",
    };
  if (action === "shop.reactivated" || action === "staff.reactivated")
    return { icon: PlayCircle, color: "bg-emerald-50 text-emerald-600 ring-emerald-100" };
  if (action === "staff.created")
    return { icon: UserPlus, color: "bg-emerald-50 text-emerald-600 ring-emerald-100" };
  if (action.endsWith(".created"))
    return {
      icon: action.startsWith("product") ? Package : Plus,
      color: "bg-brand-50 text-brand-600 ring-brand-100",
    };
  if (action.startsWith("subscription"))
    return { icon: CreditCard, color: "bg-sky-50 text-sky-600 ring-sky-100" };
  if (action.endsWith(".password_reset"))
    return { icon: KeyRound, color: "bg-slate-100 text-slate-600 ring-slate-200" };
  if (action.includes("settings"))
    return { icon: Settings, color: "bg-slate-100 text-slate-600 ring-slate-200" };
  return { icon: Pencil, color: "bg-slate-100 text-slate-600 ring-slate-200" };
}

/** Shows simple metadata (name, reason, plan, …) as "key: value" text. */
function describe(metadata: Json): string {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  return Object.entries(metadata)
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${String(v)}`)
    .join(" · ");
}

/** Activity as a vertical timeline: icon, what happened, where, who, when. */
export function ActivityTable({ entries }: { entries: ActivityEntry[] }) {
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <span className="rounded-full bg-slate-100 p-3 text-slate-400">
          <History className="size-5" aria-hidden />
        </span>
        <p className="text-sm text-slate-500">No activity recorded.</p>
      </div>
    );
  }

  return (
    <ol className="px-5 py-2">
      {entries.map((entry, i) => {
        const { icon: Icon, color } = styleFor(entry.action);
        const details = describe(entry.metadata);
        return (
          <li key={entry.id} className="relative flex gap-4 py-3">
            {i < entries.length - 1 ? (
              <span
                className="absolute top-11 bottom-0 left-[17px] w-px bg-slate-200"
                aria-hidden
              />
            ) : null}
            <span
              className={cn(
                "relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full ring-4 ring-white",
                color,
              )}
            >
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="text-sm text-slate-800">
                  <span className="font-medium">{humanizeAction(entry.action)}</span>
                  {" · "}
                  {entry.shop ? (
                    <Link
                      href={`/admin/shops/${entry.shop.id}`}
                      className="text-brand-700 font-medium hover:underline"
                    >
                      {entry.shop.name}
                    </Link>
                  ) : (
                    <span className="text-slate-500">Platform</span>
                  )}
                </p>
                <time
                  dateTime={entry.createdAt}
                  className="text-xs whitespace-nowrap text-slate-400"
                >
                  {formatDateTime(entry.createdAt)}
                </time>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                by {entry.actor ? entry.actor.fullName || entry.actor.email : "a deleted user"}
                {details ? <span className="text-slate-400"> · {details}</span> : null}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
