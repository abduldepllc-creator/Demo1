"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY = 10_000;

/** Refreshes an open page when something changes in the admin panel. The
 *  visitor's cart, scroll position and typed text stay as they are. */
export function LiveUpdates() {
  const router = useRouter();
  useEffect(() => {
    let known: number | null = null;
    let last = 0;
    async function check() {
      if (document.hidden || Date.now() - last < 3000) return;
      last = Date.now();
      try {
        const response = await fetch("/api/version");
        if (!response.ok) return;
        const { version } = (await response.json()) as { version: number };
        if (known !== null && version !== known) router.refresh();
        known = version;
      } catch {
        // Offline: try again next time.
      }
    }
    void check();
    const timer = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);
  return null;
}
