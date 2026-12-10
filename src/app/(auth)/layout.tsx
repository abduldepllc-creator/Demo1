import { BarChart3, ShieldCheck, Store, Zap } from "lucide-react";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Private by design",
    text: "Every shop's data is isolated at the database level.",
  },
  {
    icon: Zap,
    title: "Fast at the counter",
    text: "Scan, discount and take payment in seconds.",
  },
  {
    icon: BarChart3,
    title: "Know your numbers",
    text: "Live sales, stock and profit for every shop.",
  },
];

/** Split-screen frame for sign-in pages: brand panel (large screens) + form. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1">
      {/* Brand panel */}
      <section
        aria-label="About Multi-Tenant POS"
        className="bg-brand-950 relative hidden w-[45%] max-w-2xl flex-col justify-between overflow-hidden p-12 text-white lg:flex"
      >
        {/* Decorative glow and grid */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_40rem_at_-10%_-10%,var(--color-brand-600),transparent_60%),radial-gradient(40rem_30rem_at_110%_110%,var(--color-brand-800),transparent_60%)] opacity-80"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.04)_1px,transparent_1px)] [background-size:48px_48px]"
        />

        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
            <Store className="size-5" aria-hidden />
          </span>
          <span className="text-lg font-semibold tracking-tight">Multi-Tenant POS</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Run every shop from one place.
          </h2>
          <p className="text-brand-100/80 mt-4 text-base">
            One secure platform for owners, managers and cashiers, from the first sale of the day to
            the monthly report.
          </p>
          <ul className="mt-10 space-y-5">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon className="text-brand-200 size-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="text-brand-100/70 block text-sm">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-brand-200/60 relative text-xs">© Multi-Tenant POS</p>
      </section>

      {/* Form */}
      <section className="flex flex-1 items-center justify-center bg-white px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="from-brand-500 to-brand-700 flex size-9 items-center justify-center rounded-lg bg-linear-to-br text-white">
              <Store className="size-5" aria-hidden />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              Multi-Tenant POS
            </span>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
