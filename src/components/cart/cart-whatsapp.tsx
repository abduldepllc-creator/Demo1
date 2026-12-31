import { WhatsAppLink } from "@/components/ui/whatsapp";
import { cartMessage } from "@/lib/whatsapp";
import { cartHasProblem, useCart } from "@/stores/cart";
import type { StoreSettings } from "@/types";

/** Sends the whole cart to the shop as a WhatsApp message. */
export function CartWhatsApp({ settings, className }: { settings: StoreSettings; className?: string }) {
  const lines = useCart((state) => state.lines);
  const coupon = useCart((state) => state.coupon);
  if (!settings.whatsapp || cartHasProblem(lines)) return null;
  return (
    <WhatsAppLink
      number={settings.whatsapp}
      message={cartMessage(lines, settings, { coupon })}
      className={className}
    >
      Order on WhatsApp
    </WhatsAppLink>
  );
}
