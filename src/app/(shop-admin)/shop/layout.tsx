import { MonitorSmartphone } from "lucide-react";
import Link from "next/link";
import { SidebarShell } from "@/components/layout/sidebar-shell";
import { ROLE_HOME } from "@/constants/routes";

const openPos = (
  <Link
    href="/pos/checkout"
    className="bg-brand-600 shadow-brand-950/40 hover:bg-brand-500 flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-white shadow-lg transition-colors"
  >
    <MonitorSmartphone className="size-4" aria-hidden /> Open POS
  </Link>
);

export default function ShopAdminLayout({ children }: LayoutProps<"/shop">) {
  return (
    <SidebarShell
      area="shop"
      subtitle="Shop Admin"
      homeHref={ROLE_HOME.shop_admin}
      action={openPos}
    >
      {children}
    </SidebarShell>
  );
}
