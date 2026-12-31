"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY = 10_000;

/** Refreshes an open page when something changes in the admin panel. The
 *  visitor's cart, scroll position and typed text stay as they are.
 *  `version` is the state of the catalogue this page was made from. */
export function LiveUpdates({ version: made }: { version: number }) {
  const router = useRouter();
  useEffect(() => {
    let known = made;
    let last = 0;
    async function check() {
      if (document.hidden || Date.now() - last < 3000) return;
      last = Date.now();
      try {
        const response = await fetch(`/api/version?made=${known}`);
        if (!response.ok) return;
        const { version } = (await response.json()) as { version: number };
        if (version !== known) router.refresh();
        known = version;
      } catch {
        // Offline: try again next time.
      }
    }
    // Not in the first moments, when the page has more important things to do.
    const first = setTimeout(check, 2500);
    const timer = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, made]);
  return null;
}
