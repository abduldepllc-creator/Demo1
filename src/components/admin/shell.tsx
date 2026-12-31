"use client";

import {
  Bell,
  BellRing,
  Coins,
  Boxes,
  ChartColumn,
  ExternalLink,
  Images,
  LayoutGrid,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingBag,
  Star,
  TicketPercent,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { toast, Toaster } from "sonner";
import logo from "../../../public/images/brand/logo.webp";
import { logout } from "@/actions/admin";
import { Drawer } from "@/components/ui/drawer";
import { ADMIN_PATH } from "@/config/admin";
import { formatPrice } from "@/lib/utils";
import type { Pulse } from "@/types/admin";
import { ConfirmHost } from "./confirm";

type Item = { path: string; label: string; icon: LucideIcon; count?: (pulse: Pulse) => number };

const groups: { title: string; items: Item[] }[] = [
  {
    title: "Sell",
    items: [
      { path: "", label: "Dashboard", icon: ChartColumn },
      { path: "/orders", label: "Orders", icon: ShoppingBag, count: (p) => p.pendingOrders },
      { path: "/profit", label: "Profit", icon: Coins },
      { path: "/customers", label: "Customers", icon: Users },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { path: "/products", label: "Products", icon: Package },
      { path: "/categories", label: "Categories", icon: LayoutGrid },
      { path: "/inventory", label: "Inventory", icon: Boxes },
      { path: "/stock-requests", label: "Stock requests", icon: BellRing, count: (p) => p.stockRequests },
    ],
  },
  {
    title: "Marketing",
    items: [
      { path: "/popups", label: "Popups", icon: Megaphone },
      { path: "/banners", label: "Banners", icon: Images },
      { path: "/coupons", label: "Coupons", icon: TicketPercent },
      { path: "/subscribers", label: "Subscribers", icon: Mail },
    ],
  },
  {
    title: "Talk",
    items: [
      { path: "/reviews", label: "Reviews", icon: Star, count: (p) => p.pendingReviews },
      { path: "/messages", label: "Messages", icon: MessageSquare, count: (p) => p.unreadMessages },
    ],
  },
  { title: "Shop", items: [{ path: "/settings", label: "Settings", icon: Settings }] },
];

const CHECK_EVERY = 3000;
/** An open tab in the background still announces orders, with less hurry. */
const CHECK_HIDDEN = 15_000;
/** Everything updates by itself, except the large forms: nothing may change
 *  there while the admin is typing. */
const formPages = [/^\/products\/./, /^\/orders\/new$/, /^\/settings$/];
const isLive = () => {
  const page = window.location.pathname.slice(ADMIN_PATH.length);
  return !formPages.some((pattern) => pattern.test(page));
};

function usePulse() {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const last = useRef<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    let askedAt = 0;
    async function check() {
      if (document.hidden && (last.current === null || Date.now() - askedAt < CHECK_HIDDEN)) return;
      askedAt = Date.now();
      try {
        const response = await fetch("/api/admin/pulse", { cache: "no-store" });
        if (stopped) return;
        if (response.status === 401) {
          router.replace(`${ADMIN_PATH}/login`);
          return;
        }
        if (!response.ok) return;
        const next = (await response.json()) as Pulse;
        const before = last.current === null ? null : (JSON.parse(last.current) as Pulse);
        const text = JSON.stringify(next);
        if (text === last.current) return;
        last.current = text;
        setPulse(next);
        if (!before) return;
        const order = next.latestOrder;
        if (order && order.id !== before.latestOrder?.id && next.pendingOrders > before.pendingOrders) {
          toast.success(`New order ${order.number}`, {
            description: `${order.name}, ${formatPrice(order.total)}`,
            duration: 15_000,
            action: { label: "Open", onClick: () => router.push(`${ADMIN_PATH}/orders/${order.id}`) },
          });
        }
        if (next.unreadMessages > before.unreadMessages) toast.info("New message from a customer");
        if (next.pendingReviews > before.pendingReviews) toast.info("New review waiting for you");
        const cancelled = next.latestCancelled;
        if (cancelled && cancelled.id !== before.latestCancelled?.id) {
          toast.warning(`${cancelled.name} cancelled order ${cancelled.number}`, {
            duration: 15_000,
            action: { label: "Open", onClick: () => router.push(`${ADMIN_PATH}/orders/${cancelled.id}`) },
          });
        }
        if (next.stockRequests > before.stockRequests) {
          toast.info("A customer waits for something that is back in stock");
        }
        if (isLive()) router.refresh();
      } catch {
        // Offline for a moment. The next check will tell.
      }
    }
    void check();
    const timer = setInterval(check, CHECK_EVERY);
    window.addEventListener("admin-changed", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("admin-changed", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);
  return pulse;
}

function NavLinks({ pulse, onNavigate }: { pulse: Pulse | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1 px-3 text-sm text-white/55">{group.title}</p>
          <ul className="space-y-0.5">
            {group.items.map(({ path, label, icon: Icon, count }) => {
              const href = ADMIN_PATH + path;
              const active = path ? pathname.startsWith(href) : pathname === href;
              const number = pulse && count ? count(pulse) : 0;
              return (
                <li key={path}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`group relative isolate flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors ${active ? "text-navy-950" : "text-white/85 hover:bg-white/10 hover:text-white"}`}
                  >
                    {active && (
                      <span
                        aria-hidden
                        className="animate-rise absolute inset-0 -z-10 rounded-lg bg-linear-to-r from-gold-400 to-orange-500"
                      />
                    )}
                    <Icon aria-hidden className="size-5 transition-transform group-hover:scale-115" />
                    {label}
                    {number > 0 && (
                      <span
                        key={number}
                        className={`animate-pop ml-auto min-w-6 rounded-full px-1.5 text-center text-sm font-bold ${active ? "bg-navy-950 text-white" : "bg-orange-500 text-navy-950"}`}
                      >
                        {number > 99 ? "99+" : number}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href={ADMIN_PATH} className="m-3 flex justify-center rounded-xl bg-white p-3">
      <Image src={logo} alt="K&K Traders admin" sizes="140px" loading="eager" className="h-12 w-auto" />
    </Link>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [menu, setMenu] = useState(false);
  const pulse = usePulse();
  const waiting = pulse?.pendingOrders ?? 0;
  const links = (onNavigate?: () => void) => (
    // The current address is not known while the page frame is prebuilt.
    <Suspense>
      <NavLinks pulse={pulse} onNavigate={onNavigate} />
    </Suspense>
  );
  return (
    <div className="flex min-h-dvh bg-surface print:bg-white">
      <aside className="on-navy sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-hidden bg-navy-900 text-white lg:flex print:hidden">
        <div aria-hidden className="aurora opacity-70" />
        <div className="relative flex min-h-0 flex-1 flex-col">
          <Brand />
          {links()}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-white/90 px-3 backdrop-blur sm:px-6 print:hidden">
          <button
            type="button"
            onClick={() => setMenu(true)}
            aria-label="Menu"
            className="icon-btn lg:hidden"
          >
            <Menu aria-hidden className="size-6" />
          </button>
          <Image src={logo} alt="" sizes="100px" className="h-9 w-auto lg:hidden" />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link
              href={`${ADMIN_PATH}/orders?status=pending`}
              aria-label={`${waiting} new orders`}
              className="icon-btn relative"
            >
              <Bell aria-hidden className={`size-5 ${waiting ? "text-orange-700" : ""}`} />
              {waiting > 0 && (
                <span
                  aria-hidden
                  className="absolute top-2 right-2 size-2.5 rounded-full bg-orange-500 ring-2 ring-white"
                />
              )}
            </Link>
            <a
              href="/"
              target="_blank"
              className="btn btn-outline px-3 sm:px-5"
              aria-label="Open the website"
            >
              <ExternalLink aria-hidden className="size-4" />
              <span className="hidden sm:inline">Open website</span>
            </a>
            <form action={logout}>
              <button type="submit" className="btn btn-outline px-3 sm:px-5" aria-label="Log out">
                <LogOut aria-hidden className="size-4" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[110rem] flex-1 p-4 sm:p-6 lg:p-8 print:p-0">{children}</main>
      </div>

      <Drawer open={menu} onClose={() => setMenu(false)} title="Menu" side="left" className="max-w-80">
        <div className="on-navy flex min-h-0 flex-1 flex-col bg-navy-900 text-white">
          {links(() => setMenu(false))}
        </div>
      </Drawer>
      <ConfirmHost />
      <Toaster richColors closeButton position="top-right" offset={{ top: 76 }} mobileOffset={{ top: 72 }} />
    </div>
  );
}
