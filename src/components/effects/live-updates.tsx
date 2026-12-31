"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { syncCart } from "@/components/cart/use-cart-sync";
import { poll } from "@/lib/poll";

/** Refreshes an open page when something changes in the admin panel. The
 *  visitor's cart, scroll position and typed text stay as they are.
 *  `version` is the state of the catalogue this page was made from. */
export function LiveUpdates({ version: made }: { version: number }) {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    return poll(async () => {
      const response = await fetch(`/api/version?made=${made}`);
      if (!response.ok) return;
      const { version } = (await response.json()) as { version: number };
      // A refreshed page comes with its own version, which starts this effect
      // again. If it stays old, a few more tries follow, but never without end.
      if (version === made || tries++ >= 5) return;
      router.refresh();
      // Prices and stock in the cart follow too.
      void syncCart().catch(() => {});
    });
  }, [router, made]);
  return null;
}
