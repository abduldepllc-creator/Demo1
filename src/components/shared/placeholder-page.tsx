import { Construction } from "lucide-react";
import type { SessionUser } from "@/lib/auth/types";
import { ROLE_LABELS } from "@/constants/roles";

/** Temporary page body for areas whose features are built in a later step. */
export function PlaceholderPage({
  title,
  user,
  comingIn,
  items,
}: {
  title: string;
  user: SessionUser;
  comingIn: string;
  items: string[];
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Welcome, {user.fullName || user.email}. You are signed in as{" "}
          <span className="font-medium text-slate-700">{ROLE_LABELS[user.role]}</span>
          {user.shop ? (
            <>
              {" "}
              of <span className="font-medium text-slate-700">{user.shop.name}</span>
            </>
          ) : null}
          .
        </p>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6">
        <div className="flex items-center gap-2 text-slate-700">
          <Construction className="size-5" aria-hidden />
          <p className="font-medium">Coming in {comingIn}</p>
        </div>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-sm text-slate-600">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded bg-slate-100" />
      <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
    </div>
  );
}
