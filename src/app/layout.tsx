import type { Metadata, Viewport } from "next";
import { Figtree, Kanit } from "next/font/google";
import { site } from "@/config/site";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const kanit = Kanit({
  subsets: ["latin"],
  weight: "600",
  style: ["normal", "italic"],
  variable: "--font-kanit",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { type: "website", siteName: site.name, locale: "en_PK" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0a1a44" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${kanit.variable}`}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
