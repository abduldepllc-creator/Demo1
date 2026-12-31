import type { PaymentMethod } from "@/types";

export const paymentLabels: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  bank: "Bank transfer",
  easypaisa: "Easypaisa",
  jazzcash: "JazzCash",
};

/** In the order they are offered. */
export const paymentMethods = Object.keys(paymentLabels) as PaymentMethod[];
