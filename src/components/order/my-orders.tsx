"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatPrice } from "@/lib/utils";
import { useOrders } from "@/stores/orders";

/** Orders placed in this browser, one tap away without typing anything. */
export function MyOrders() {
  const orders = useOrders((state) => state.orders);
  if (orders.length === 0) return null;
  return (
    <section className="animate-rise mb-12">
      <h2 className="mb-4 text-2xl font-semibold">Your orders on this device</h2>
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {orders.map((order) => (
          <li key={order.token}>
            <Link
              href={`/order/${order.token}`}
              className="group flex items-center gap-4 px-5 py-4 hover:bg-surface"
            >
              <span className="min-w-0 flex-1">
                <strong className="block group-hover:text-navy-700">{order.number}</strong>
                <span className="text-sm text-muted">
                  {new Date(order.at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "Asia/Karachi",
                  })}
                </span>
              </span>
              <span className="font-semibold">{formatPrice(order.total)}</span>
              <ChevronRight
                aria-hidden
                className="size-5 text-orange-500 transition-transform group-hover:translate-x-1"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
