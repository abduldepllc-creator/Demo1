import { Store } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AreaNav, AreaNavFallback, type NavItem } from "./area-nav";
import { UserMenu } from "./user-menu";

type AppShellProps = {
  /** e.g. "Point of Sale" */
  areaLabel: string;
  homeHref: string;
  /** Section links shown in the top bar. */
  nav?: NavItem[];
  /** Extra content at the end of the bar (may read the session; shown inside Suspense). */
  navExtra?: ReactNode;
  children: ReactNode;
};

/**
 * Frame for the till: one compact dark bar (brand, sections, user) so the
 * cashier keeps as much screen as possible for products and the cart. The bar
 * is static (instant); the signed-in user's details stream in behind
 * <Suspense>. Plain CSS only: no blur or animation, so it stays fast on
 * low-end till computers.
 *
 * The shell only DISPLAYS the user. Access is checked by requireRole() in each
 * page, because layouts do not re-run on client-side navigation.
 */
export function AppShell({ areaLabel, homeHref, nav, navExtra, children }: AppShellProps) {
  const links =
    nav && nav.length > 0 ? (
      // The current path is request data on dynamic routes, hence Suspense.
      <Suspense fallback={<AreaNavFallback items={nav} />}>
        <AreaNav items={nav} />
      </Suspense>
    ) : null;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-sm print:hidden">
        <div className="mx-auto flex h-14 max-w-screen-2xl items-center gap-4 px-3 sm:px-5">
          <Link
            href={homeHref}
            className="focus-visible:outline-brand-400 flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="bg-brand-500 flex size-8 items-center justify-center rounded-lg shadow-sm">
              <Store className="size-4.5 text-white" aria-hidden />
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-sm font-semibold tracking-tight">Multi-Tenant POS</span>
              <span className="block text-[11px] font-medium text-slate-400">{areaLabel}</span>
            </span>
          </Link>
          {links ? <div className="hidden min-w-0 md:block">{links}</div> : null}
          <div className="ml-auto flex shrink-0 items-center gap-3">
            {navExtra ? <Suspense fallback={null}>{navExtra}</Suspense> : null}
            <Suspense fallback={<div className="h-8 w-32 rounded-lg bg-white/10" />}>
              <UserMenu />
            </Suspense>
          </div>
        </div>
        {/* Phones and small tablets: the sections get their own row. */}
        {links ? (
          <div className="border-t border-white/10 px-3 py-1.5 md:hidden">{links}</div>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-3 py-4 sm:px-5 sm:py-5 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
