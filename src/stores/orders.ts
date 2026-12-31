import { create } from "zustand";
import { persist } from "zustand/middleware";

type SavedOrder = { token: string; number: string; total: number; at: string };

/** The visitor's own orders and delivery details, kept only in this browser. */
export const useOrders = create<{
  orders: SavedOrder[];
  /** Filled in for the next checkout. Empty when the customer does not want that. */
  customer: Record<string, string>;
  ready: boolean;
  add: (order: SavedOrder) => void;
  setCustomer: (customer: Record<string, string>) => void;
}>()(
  persist(
    (set) => ({
      orders: [],
      customer: {},
      ready: false,
      add: (order) =>
        set((state) => ({
          orders: [order, ...state.orders.filter((o) => o.token !== order.token)].slice(0, 20),
        })),
      setCustomer: (customer) => set({ customer }),
    }),
    {
      name: "kk-orders",
      version: 1,
      skipHydration: true,
      partialize: ({ orders, customer }) => ({ orders, customer }),
      onRehydrateStorage: () => () => useOrders.setState({ ready: true }),
    },
  ),
);
