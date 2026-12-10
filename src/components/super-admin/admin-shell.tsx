import type { ReactNode } from "react";
import { SidebarShell } from "@/components/layout/sidebar-shell";
import { ROLE_HOME } from "@/constants/routes";

/** Frame of the Super Admin area (shared sidebar shell). */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <SidebarShell area="admin" subtitle="Platform Admin" homeHref={ROLE_HOME.super_admin}>
      {children}
    </SidebarShell>
  );
}
