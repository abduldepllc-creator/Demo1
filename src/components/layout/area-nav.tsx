"use client";

import { Clock, ReceiptText, ShoppingCart, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { matchesPrefix } from "@/constants/routes";
import { cn } from "@/lib/utils/cn";

/** Icons by name: a server layout can't pass icon components to this client component. */
const ICONS = { checkout: ShoppingCart, receipts: ReceiptText, shift: Clock } satisfies Record<
  string,
  LucideIcon
>;

export type NavItem = { href: string; label: string; icon?: keyof typeof ICONS };

const base =
  "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400";
const idle = "text-slate-300 hover:bg-white/10 hover:text-white";
const active = "bg-white text-slate-900 shadow-sm";

/** Navigation tabs for the POS top bar (dark), highlighting the current section. */
export function AreaNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return <NavLinks items={items} isActive={(href) => matchesPrefix(pathname, href)} />;
}

/** Same links without highlighting: the Suspense fallback while the path is unknown. */
export function AreaNavFallback({ items }: { items: NavItem[] }) {
  return <NavLinks items={items} isActive={() => false} />;
}

function NavLinks({ items, isActive }: { items: NavItem[]; isActive: (href: string) => boolean }) {
  return (
    <nav aria-label="Sections" className="flex min-w-0 gap-1 overflow-x-auto">
      {items.map((item) => {
        const current = isActive(item.href);
        const Icon = item.icon ? ICONS[item.icon] : null;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? "page" : undefined}
            className={cn(base, current ? active : idle)}
          >
            {Icon ? (
              <Icon
                className={cn("size-4", current ? "text-brand-600" : "text-slate-400")}
                aria-hidden
              />
            ) : null}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
