import { LogOut } from "lucide-react";
import { signOut } from "@/actions/auth";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/constants/roles";
import { getSessionUser } from "@/lib/auth/dal";

/** Signed-in user's name, role and shop, and a sign-out button, for the dark POS bar. */
export async function UserMenu() {
  const user = await getSessionUser();
  if (!user) return null;
  const name = user.fullName || user.email;

  return (
    <div className="flex items-center gap-3">
      <div className="hidden items-center gap-2.5 lg:flex">
        <Avatar name={name} size="sm" />
        <div className="leading-tight">
          <p className="max-w-48 truncate text-sm font-medium text-white">{name}</p>
          <p className="max-w-48 truncate text-xs text-slate-400">
            {ROLE_LABELS[user.role]}
            {user.shop ? ` · ${user.shop.name}` : ""}
          </p>
        </div>
      </div>
      <SignOutButton onDark />
    </div>
  );
}

export function SignOutButton({ onDark = false }: { onDark?: boolean }) {
  return (
    <form action={signOut}>
      {onDark ? (
        <button
          type="submit"
          className="focus-visible:outline-brand-400 inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-slate-300 ring-1 ring-white/15 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <LogOut className="size-4" aria-hidden />
          <span className="hidden sm:inline">Sign out</span>
          <span className="sr-only sm:hidden">Sign out</span>
        </button>
      ) : (
        <Button type="submit" variant="secondary" size="sm">
          <LogOut className="size-4" aria-hidden />
          Sign out
        </Button>
      )}
    </form>
  );
}
