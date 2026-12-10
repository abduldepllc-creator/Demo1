import { LogOut, Store } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { signOut } from "@/actions/auth";
import { Avatar } from "@/components/ui/avatar";
import { getSessionUser } from "@/lib/auth/dal";
import { MobileNav, SidebarLinks, SidebarLinksFallback, type NavArea } from "./sidebar-nav";

function Brand({ href, subtitle }: { href: string; subtitle: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <span className="from-brand-400 to-brand-700 shadow-brand-900/40 flex size-9 items-center justify-center rounded-lg bg-linear-to-br shadow-lg">
        <Store className="size-5 text-white" aria-hidden />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-white">Multi-Tenant POS</span>
        <span className="block text-xs text-slate-400">{subtitle}</span>
      </span>
    </Link>
  );
}

/** Signed-in user (and their shop) + sign out. Reads the session, so it sits inside Suspense. */
async function UserCard() {
  const user = await getSessionUser();
  if (!user) return null;
  const name = user.fullName || user.email;
  return (
    <div className="flex items-center gap-3 rounded-lg px-2 py-2">
      <Avatar name={name} size="sm" className="bg-white/10 text-white" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{name}</p>
        <p className="truncate text-xs text-slate-400">{user.shop?.name ?? user.email}</p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          aria-label="Sign out"
          title="Sign out"
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}

const userCard = (
  <Suspense fallback={<div className="h-12 animate-pulse rounded-lg bg-white/5" />}>
    <UserCard />
  </Suspense>
);

/**
 * Frame for a role area: dark sidebar with grouped navigation on large
 * screens, top bar with a slide-in menu on phones. Displays the user only;
 * every page still checks access with requireRole().
 */
export function SidebarShell({
  area,
  subtitle,
  homeHref,
  action,
  children,
}: {
  area: NavArea;
  subtitle: string;
  homeHref: string;
  /** Prominent button above the navigation (e.g. "Open POS"). */
  action?: ReactNode;
  children: ReactNode;
}) {
  const brand = <Brand href={homeHref} subtitle={subtitle} />;
  return (
    <div className="flex min-h-full flex-1 bg-slate-50">
      {/* Sidebar (lg and up) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-900 lg:flex print:hidden">
        <div className="px-5 py-5">{brand}</div>
        {action ? <div className="px-3 pb-3">{action}</div> : null}
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
          <Suspense fallback={<SidebarLinksFallback area={area} />}>
            <SidebarLinks area={area} />
          </Suspense>
        </nav>
        <div className="border-t border-white/10 p-3">{userCard}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top bar (below lg) */}
        <header className="sticky top-0 z-20 flex items-center justify-between bg-slate-900 px-4 py-3 lg:hidden print:hidden">
          {brand}
          <Suspense fallback={null}>
            <MobileNav area={area} brand={brand} action={action} footer={userCard} />
          </Suspense>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
