import { AdminShell } from "@/components/super-admin/admin-shell";

export default function SuperAdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
