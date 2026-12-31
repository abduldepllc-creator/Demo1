import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin | K&K Traders", template: "%s | K&K admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
