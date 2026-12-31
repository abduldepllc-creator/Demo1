import type { ProductOptions, StoreSettings } from "@/types";

const number = new Intl.NumberFormat("en-US");

export function formatPrice(rupees: number) {
  return `Rs. ${number.format(rupees)}`;
}

export function discountPercent(price: number, compareAt: number | null) {
  return compareAt && compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0;
}

export function formatOptions(options: ProductOptions) {
  return Object.entries(options)
    .map(([name, value]) => `${name}: ${value}`)
    .join(", ");
}

export function shippingFor(
  subtotal: number,
  settings: Pick<StoreSettings, "shippingFee" | "freeShippingThreshold">,
) {
  const { shippingFee, freeShippingThreshold } = settings;
  return freeShippingThreshold !== null && subtotal >= freeShippingThreshold ? 0 : shippingFee;
}

export function whatsappLink(number: string, message: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** crypto.randomUUID needs HTTPS; this also works when testing on a phone over Wi-Fi. */
export function createUuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
