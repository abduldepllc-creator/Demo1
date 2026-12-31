import { Banknote, RefreshCw, Truck } from "lucide-react";
import { paymentLabels, paymentMethods } from "@/config/payments";
import { formatPrice } from "@/lib/utils";
import type { StoreSettings } from "@/types";

const online = new Intl.ListFormat("en", { type: "disjunction" });

export function ServiceStrip({ settings }: { settings: StoreSettings }) {
  const others = paymentMethods
    .filter((method) => method !== "cod" && settings.payments[method] !== undefined)
    .map((method) => paymentLabels[method]);
  const services = [
    settings.payments.cod === undefined
      ? { icon: Banknote, title: "Easy payment", text: `Pay by ${online.format(others)}.` }
      : {
          icon: Banknote,
          title: "Pay on delivery",
          text: others.length
            ? `Or pay before by ${online.format(others)}.`
            : "Pay the rider in cash when your order arrives.",
        },
    {
      icon: Truck,
      title: `${formatPrice(settings.shippingFee)} delivery`,
      text:
        settings.freeShippingThreshold === null
          ? "One flat fee, anywhere in Pakistan."
          : `Free when you spend ${formatPrice(settings.freeShippingThreshold)} or more.`,
    },
    { icon: RefreshCw, title: "7-day exchange", text: "Wrong size or a fault? We will sort it out." },
  ];
  return (
    <section aria-label="How we serve you" className="border-b border-line bg-white">
      <ul className="container-page grid gap-x-8 gap-y-5 py-7 md:grid-cols-3">
        {services.map(({ icon: Icon, title, text }) => (
          <li key={title} className="group flex items-center gap-4">
            <span className="flex size-14 shrink-0 -skew-x-12 items-center justify-center rounded-lg bg-navy-900 text-gold-400 transition duration-300 group-hover:-translate-y-1 group-hover:bg-orange-500 group-hover:text-navy-950">
              <Icon aria-hidden className="size-7 skew-x-12" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="font-sans font-semibold">{title}</h2>
              <p className="text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
