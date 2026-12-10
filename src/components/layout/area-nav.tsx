"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { matchesPrefix } from "@/constants/routes";
import { cn } from "@/lib/utils/cn";

export type NavItem = { href: string; label: string };

const base = "rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors";
const idle = "text-slate-600 hover:bg-slate-100 hover:text-slate-900";
const active = "bg-slate-900 text-white";

/** Navigation links for a role area, highlighting the current section. */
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
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? "page" : undefined}
            className={cn(base, current ? active : idle)}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
