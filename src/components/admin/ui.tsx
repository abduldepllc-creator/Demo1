import { ImageOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { WhatsAppIcon } from "@/components/ui/whatsapp";
import { orderStatuses } from "@/config/admin";
import { paymentLabels } from "@/config/payments";
import type { Order, OrderStatus, PaymentMethod, PaymentStatus } from "@/types";

/** Building blocks of the admin pages. */

export function PageFrame({
  title,
  text,
  actions,
  fallback = <TableSkeleton />,
  children,
}: {
  title: string;
  text?: string;
  actions?: React.ReactNode;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="animate-rise mb-6 flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-3xl font-semibold italic sm:text-4xl">{title}</h1>
          {text && <p className="mt-1 max-w-2xl text-muted">{text}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {/* The heading shows at once; the data follows. */}
      <Suspense fallback={fallback}>{children}</Suspense>
    </>
  );
}

export function Panel({
  title,
  action,
  className = "",
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`min-w-0 rounded-2xl bg-white shadow-[0_1px_3px_rgb(15_27_61/0.08)] ${className}`}>
      {title && (
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-5 pt-3">
          <h2 className="text-xl font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function TableSkeleton() {
  return (
    <Panel className="space-y-3 p-5">
      <span className="sr-only">Loading</span>
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} className="skeleton h-12" style={{ opacity: 1 - index * 0.12 }} />
      ))}
    </Panel>
  );
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { label, badge } = orderStatuses.find((s) => s.value === status) ?? orderStatuses[0];
  return <Pill className={badge}>{label}</Pill>;
}

export function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex rounded-md px-2.5 py-1 text-sm font-semibold whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  );
}

/** How an order is paid, and whether the money is there. */
export function PaymentBadge({ method, status }: { method: PaymentMethod; status: PaymentStatus }) {
  return (
    <Pill className={status === "paid" ? "bg-success/10 text-success" : "bg-surface text-muted"}>
      {method === "cod" ? "Cash" : paymentLabels[method]}, {status === "paid" ? "paid" : "not paid"}
    </Pill>
  );
}

/** Marks an order that did not come through the normal checkout. */
export function ChannelBadge({ channel }: { channel: Order["channel"] }) {
  if (channel === "website") return null;
  if (channel === "phone") return <Pill className="bg-navy-700/10 text-navy-700">Phone order</Pill>;
  return (
    <Pill className="items-center gap-1.5 bg-whatsapp/20 text-[#0b5c2c]">
      <WhatsAppIcon className="size-4" />
      WhatsApp
    </Pill>
  );
}

export function LivePill({ state }: { state: { label: string; live: boolean } }) {
  return (
    <Pill className={state.live ? "bg-success/10 text-success" : "bg-surface text-muted"}>{state.label}</Pill>
  );
}

export function Thumb({ src, className = "size-12" }: { src: string | null; className?: string }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface text-muted ${className}`}
    >
      {src ? (
        <Image src={src} alt="" fill sizes="96px" className="object-contain" />
      ) : (
        <ImageOff aria-hidden className="size-5" />
      )}
    </span>
  );
}

export function Nothing({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-14 text-center text-muted">{children}</p>;
}

export function AdminPagination({
  path,
  params,
  page,
  total,
  size,
}: {
  path: string;
  params: Record<string, string | undefined>;
  page: number;
  total: number;
  size: number;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  const href = (n: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    if (n > 1) query.set("page", String(n));
    return query.size ? `${path}?${query}` : path;
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm text-muted">
      <p>
        {total.toLocaleString("en-US")} in total{pages > 1 && `, page ${page} of ${pages}`}
      </p>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex gap-2">
          {page > 1 && (
            <Link href={href(page - 1)} className="btn btn-outline py-1.5">
              Previous
            </Link>
          )}
          {page < pages && (
            <Link href={href(page + 1)} className="btn btn-outline py-1.5">
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
