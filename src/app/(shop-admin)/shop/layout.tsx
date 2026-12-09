import { AppShell } from "@/components/layout/app-shell";
import type { NavItem } from "@/components/layout/area-nav";
import { ROLE_HOME } from "@/constants/routes";

const NAV: NavItem[] = [
  { href: "/shop/dashboard", label: "Dashboard" },
  { href: "/shop/products", label: "Products" },
  { href: "/shop/categories", label: "Categories" },
  { href: "/shop/inventory", label: "Inventory" },
  { href: "/shop/sales", label: "Sales" },
  { href: "/shop/reports", label: "Reports" },
  { href: "/shop/customers", label: "Customers" },
  { href: "/shop/staff", label: "Staff" },
  { href: "/shop/settings", label: "Settings" },
  { href: "/pos/checkout", label: "Open POS →" },
];

export default function ShopAdminLayout({ children }: LayoutProps<"/shop">) {
  return (
    <AppShell areaLabel="Shop Admin" homeHref={ROLE_HOME.shop_admin} nav={NAV}>
      {children}
    </AppShell>
  );
}
