import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartVariant } from "@/types";

export type CartLine = CartVariant & { quantity: number };

type CartState = {
  lines: CartLine[];
  /** False until the saved cart has been read from the browser. */
  ready: boolean;
  isOpen: boolean;
  /** A discount code the customer entered or took from a popup. */
  coupon: string;
  setCoupon: (code: string) => void;
  add: (item: CartVariant, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  /** Replaces saved prices and stock with current ones. Lines without a
   *  current version are no longer sold and get stock 0. */
  sync: (current: CartVariant[], requestedIds: string[]) => void;
  clear: () => void;
  setOpen: (isOpen: boolean) => void;
};

const clamp = (quantity: number, stock: number) => Math.max(1, Math.min(quantity, stock, 100));

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      ready: false,
      isOpen: false,
      coupon: "",
      setCoupon: (coupon) => set({ coupon: coupon.trim().toUpperCase() }),
      add: (item, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((l) => l.variantId === item.variantId);
          const next = {
            ...item,
            quantity: clamp((existing?.quantity ?? 0) + quantity, item.stock),
          };
          return {
            isOpen: true,
            lines: existing ? state.lines.map((l) => (l === existing ? next : l)) : [...state.lines, next],
          };
        }),
      setQuantity: (variantId, quantity) =>
        set((state) => ({
          lines: state.lines.map((l) =>
            l.variantId === variantId ? { ...l, quantity: clamp(quantity, l.stock) } : l,
          ),
        })),
      remove: (variantId) =>
        set((state) => ({ lines: state.lines.filter((l) => l.variantId !== variantId) })),
      sync: (current, requestedIds) =>
        set((state) => ({
          lines: state.lines.map((line) => {
            if (!requestedIds.includes(line.variantId)) return line;
            const fresh = current.find((c) => c.variantId === line.variantId);
            return fresh ? { ...line, ...fresh } : { ...line, stock: 0 };
          }),
        })),
      clear: () => set({ lines: [], coupon: "" }),
      setOpen: (isOpen) => set({ isOpen }),
    }),
    {
      name: "kk-cart",
      version: 1,
      skipHydration: true,
      partialize: ({ lines, coupon }) => ({ lines, coupon }),
      onRehydrateStorage: () => () => useCart.setState({ ready: true }),
    },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.price * l.quantity, 0);
export const cartHasProblem = (lines: CartLine[]) => lines.some((l) => l.quantity > l.stock);
