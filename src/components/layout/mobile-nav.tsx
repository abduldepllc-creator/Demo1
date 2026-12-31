"use client";

import { Heart, House, ShoppingBag, ShoppingCart, Truck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CountBadge } from "@/components/ui/count-badge";
import { cartCount, useCart } from "@/stores/cart";
import { useWishlist } from "@/stores/wishlist";

/** Main links within reach of the thumb. Hidden where a page has its own bottom bar. */
export function MobileNav() {
  const path = usePathname();
  const cart = useCart((state) => cartCount(state.lines));
  const setOpen = useCart((state) => state.setOpen);
  const saved = useWishlist((state) => state.slugs.length);
  if (/^\/(product|checkout|cart)(\/|$)/.test(path)) return null;

  const item =
    "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium transition active:scale-90";
  const links = [
    { href: "/", label: "Home", icon: House, count: 0 },
    { href: "/products", label: "Shop", icon: ShoppingBag, count: 0 },
    { href: "/wishlist", label: "Wishlist", icon: Heart, count: saved },
    { href: "/track-order", label: "Track", icon: Truck, count: 0 },
  ];
  return (
    <>
      <div aria-hidden className="h-16 bg-navy-900 lg:hidden" />
      <nav
        aria-label="Quick links"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {links.map(({ href, label, icon: Icon, count }) => {
          const active = path === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`${item} ${active ? "text-orange-700" : "text-muted"}`}
            >
              <span className="relative px-3">
                <Icon aria-hidden className="size-6" />
                <CountBadge count={count} />
              </span>
              {label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} className={`${item} text-muted`}>
          <span className="relative px-3">
            <ShoppingCart aria-hidden className="size-6" />
            <CountBadge count={cart} />
          </span>
          Cart
        </button>
      </nav>
    </>
  );
}
