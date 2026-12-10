"use client";

import {
  Activity,
  BarChart3,
  Boxes,
  CreditCard,
  LayoutDashboard,
  Menu,
  Package,
  ReceiptText,
  Settings,
  Store,
  Tags,
  type LucideIcon,
  UserRound,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { matchesPrefix } from "@/constants/routes";
import { cn } from "@/lib/utils/cn";

type NavSection = { title: string; items: { href: string; label: string; icon: LucideIcon }[] };

/**
 * Navigation per area. Lives in this Client Component because icon
 * components cannot be passed from Server Components as props.
 */
const NAVS = {
  admin: [
    {
      title: "Platform",
      items: [
        { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/admin/shops", label: "Shops", icon: Store },
        { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
        { href: "/admin/activity", label: "Activity", icon: Activity },
      ],
    },
  ],
  shop: [
    {
      title: "Overview",
      items: [
        { href: "/shop/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/shop/reports", label: "Reports", icon: BarChart3 },
      ],
    },
    {
      title: "Catalog",
      items: [
        { href: "/shop/products", label: "Products", icon: Package },
        { href: "/shop/categories", label: "Categories", icon: Tags },
        { href: "/shop/inventory", label: "Inventory", icon: Boxes },
      ],
    },
    {
      title: "Sales",
      items: [
        { href: "/shop/sales", label: "Sales", icon: ReceiptText },
        { href: "/shop/customers", label: "Customers", icon: UserRound },
      ],
    },
    {
      title: "Team & shop",
      items: [
        { href: "/shop/staff", label: "Staff", icon: Users },
        { href: "/shop/settings", label: "Settings", icon: Settings },
      ],
    },
  ],
} satisfies Record<string, NavSection[]>;

export type NavArea = keyof typeof NAVS;

/** Sidebar links. `pathname` null = unknown yet (prerender): nothing highlighted. */
function Links({
  area,
  pathname,
  onNavigate,
}: {
  area: NavArea;
  pathname: string | null;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-5">
      {NAVS[area].map((section) => (
        <div key={section.title}>
          <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            {section.title}
          </p>
          <ul className="space-y-1">
            {section.items.map(({ href, label, icon: Icon }) => {
              const active = pathname !== null && matchesPrefix(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-white/10 text-white"
                        : "text-slate-400 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-[18px]",
                        active ? "text-brand-300" : "text-slate-500 group-hover:text-slate-300",
                      )}
                      aria-hidden
                    />
                    {label}
                    {active ? (
                      <span className="bg-brand-400 ml-auto size-1.5 rounded-full" aria-hidden />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function SidebarLinks({ area }: { area: NavArea }) {
  return <Links area={area} pathname={usePathname()} />;
}

export function SidebarLinksFallback({ area }: { area: NavArea }) {
  return <Links area={area} pathname={null} />;
}

/** Phone/tablet: menu button that opens the navigation as a slide-in drawer. */
export function MobileNav({
  area,
  brand,
  action,
  footer,
}: {
  area: NavArea;
  brand: ReactNode;
  action?: ReactNode;
  footer: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
      >
        <Menu className="size-5" />
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        aria-label="Menu"
        className="open:animate-drawer-in m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-slate-900 p-0 text-white backdrop:bg-slate-950/60"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-4 py-4">
            {brand}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="size-5" />
            </button>
          </div>
          {action ? <div className="px-3 pb-2">{action}</div> : null}
          <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
            <Links area={area} pathname={pathname} onNavigate={() => setOpen(false)} />
          </nav>
          <div className="border-t border-white/10 p-3">{footer}</div>
        </div>
      </dialog>
    </>
  );
}
