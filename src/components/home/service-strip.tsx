import { Banknote, RefreshCw, Truck } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { StoreSettings } from "@/types";

export function ServiceStrip({ settings }: { settings: StoreSettings }) {
  const services = [
    { icon: Banknote, title: "Pay on delivery", text: "Pay the rider in cash when your order arrives." },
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
    <section aria-label="How we serve you" className="border-b border-line">
      <ul className="container-page grid gap-x-8 gap-y-5 py-7 md:grid-cols-3">
        {services.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-center gap-4">
            <Icon aria-hidden className="size-8 shrink-0 text-orange-500" strokeWidth={1.75} />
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
