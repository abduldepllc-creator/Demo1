import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import type { NavItem } from "@/components/layout/area-nav";
import { ROLE_HOME } from "@/constants/routes";
import { getSessionUser } from "@/lib/auth/dal";

const NAV: NavItem[] = [
  { href: "/pos/checkout", label: "Checkout" },
  { href: "/pos/receipts", label: "Receipts" },
  { href: "/pos/shift", label: "Shift" },
];

/** Shop Admins using the till get a way back to their dashboard. Display only. */
async function BackToAdmin() {
  const user = await getSessionUser();
  if (user?.role !== "shop_admin") return null;
  return (
    <Link
      href={ROLE_HOME.shop_admin}
      className="text-sm font-medium text-slate-600 hover:underline"
    >
      ← Shop Admin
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
