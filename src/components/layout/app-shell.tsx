import { Store } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AreaNav, AreaNavFallback, type NavItem } from "./area-nav";
import { UserMenu } from "./user-menu";

type AppShellProps = {
  /** e.g. "Platform Admin", "Shop Admin", "Point of Sale" */
  areaLabel: string;
  homeHref: string;
  /** Section links shown under the header. */
  nav?: NavItem[];
  /** Extra content at the end of the nav row (may read the session; shown inside Suspense). */
  navExtra?: ReactNode;
  children: ReactNode;
};

/**
 * Frame for the three role areas. The header and navigation are static
 * (instant), and the signed-in user's details stream in behind <Suspense>.
 *
 * The shell only DISPLAYS the user. Access is checked by requireRole() in each
 * page, because layouts do not re-run on client-side navigation.
 */
export function AppShell({ areaLabel, homeHref, nav, navExtra, children }: AppShellProps) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={homeHref} className="flex items-center gap-2 text-slate-900">
            <Store className="size-5" aria-hidden />
            <span className="font-semibold tracking-tight">Multi-Tenant POS</span>
            <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 sm:inline">
              {areaLabel}
            </span>
          </Link>
          <Suspense fallback={<div className="h-8 w-40 animate-pulse rounded bg-slate-100" />}>
            <UserMenu />
          </Suspense>
        </div>
        {nav && nav.length > 0 ? (
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 pb-2 sm:px-6">
            {/* The current path is request data on dynamic routes, hence Suspense. */}
            <Suspense fallback={<AreaNavFallback items={nav} />}>
              <AreaNav items={nav} />
            </Suspense>
            {navExtra ? <Suspense fallback={null}>{navExtra}</Suspense> : null}
          </div>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
