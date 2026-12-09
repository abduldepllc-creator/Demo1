import { LogOut } from "lucide-react";
import { signOut } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/constants/roles";
import { getSessionUser } from "@/lib/auth/dal";

/** Signed-in user's name, role, shop and a sign-out button. Reads the session. */
export async function UserMenu() {
  const user = await getSessionUser();
  if (!user) return null;

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right leading-tight sm:block">
        <p className="text-sm font-medium text-slate-900">{user.fullName || user.email}</p>
        <p className="text-xs text-slate-500">
          {ROLE_LABELS[user.role]}
          {user.shop ? ` · ${user.shop.name}` : ""}
        </p>
      </div>
      <SignOutButton />
    </div>
  );
}

export function SignOutButton() {
  return (
    <form action={signOut}>
      <Button type="submit" variant="secondary" size="sm">
        <LogOut className="size-4" aria-hidden />
        Sign out
      </Button>
    </form>
  );
}
