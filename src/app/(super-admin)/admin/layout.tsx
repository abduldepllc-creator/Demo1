import { AppShell } from "@/components/layout/app-shell";
import type { NavItem } from "@/components/layout/area-nav";
import { ROLE_HOME } from "@/constants/routes";

const NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/shops", label: "Shops" },
  { href: "/admin/subscriptions", label: "Subscriptions" },
  { href: "/admin/activity", label: "Activity" },
];

export default function SuperAdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AppShell areaLabel="Platform Admin" homeHref={ROLE_HOME.super_admin} nav={NAV}>
      {children}
    </AppShell>
  );
}
