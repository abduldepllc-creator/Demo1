"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { poll } from "@/lib/poll";
import type { Order } from "@/types";

/** Watches one order and reports every change made in the admin panel. */
export function useLiveOrder(
  query: { token: string } | { orderNumber: string; phone: string } | null,
  updatedAt: string | undefined,
  onChange: (order: Order) => void,
) {
  const body = query && JSON.stringify(query);
  useEffect(() => {
    if (!body) return;
    let known = updatedAt;
    return poll(async () => {
      const response = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!response.ok) return;
      const order = (await response.json()) as Order | null;
      if (!order || order.updatedAt === known) return;
      known = order.updatedAt;
      onChange(order);
    }, 5000);
  }, [body, updatedAt, onChange]);
}

/** Keeps the order page up to date while it is open. */
export function OrderLive({ token, updatedAt }: { token: string; updatedAt: string }) {
  const { refresh } = useRouter();
  useLiveOrder({ token }, updatedAt, refresh);
  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      <span aria-hidden className="live-dot" />
      This page updates by itself.
    </p>
  );
}
