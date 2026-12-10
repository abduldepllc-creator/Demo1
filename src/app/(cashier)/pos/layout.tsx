import { LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import type { NavItem } from "@/components/layout/area-nav";
import { ROLE_HOME } from "@/constants/routes";
import { getSessionUser } from "@/lib/auth/dal";

const NAV: NavItem[] = [
  { href: "/pos/checkout", label: "Checkout", icon: "checkout" },
  { href: "/pos/receipts", label: "Receipts", icon: "receipts" },
  { href: "/pos/shift", label: "Shift", icon: "shift" },
];

/** Shop Admins using the till get a way back to their dashboard. Display only. */
async function BackToAdmin() {
  const user = await getSessionUser();
  if (user?.role !== "shop_admin") return null;
  return (
    <Link
      href={ROLE_HOME.shop_admin}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
    >
      <LayoutDashboard className="size-4" aria-hidden />
      <span className="hidden sm:inline">Shop Admin</span>
      <span className="sr-only sm:hidden">Shop Admin</span>
    </Link>
  );
}

export default function PosLayout({ children }: LayoutProps<"/pos">) {
  return (
    <AppShell
      areaLabel="Point of Sale"
      homeHref={ROLE_HOME.cashier}
      nav={NAV}
      navExtra={<BackToAdmin />}
    >
      {children}
    </AppShell>
  );
}
