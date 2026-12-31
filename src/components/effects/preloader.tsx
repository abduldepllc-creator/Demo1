"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import logo from "../../../public/images/brand/logo.webp";
import { useUi } from "@/stores/ui";
import { SpeedLines } from "./speed-lines";

const MIN_TIME = 1500;
const MAX_TIME = 4000;
const EXIT_TIME = 650;

/** Shown on each full page load, for at least 1.5 seconds and until the page
 *  has loaded. Moving between pages does not show it again. */
export function Preloader() {
  const setLoaded = useUi((state) => state.setLoaded);
  const [phase, setPhase] = useState<"loading" | "leaving" | "gone">("loading");

  useEffect(() => {
    // Time since the visitor opened the page, not since this script ran.
    const wait = (until: number) =>
      new Promise((resolve) => setTimeout(resolve, Math.max(0, until - performance.now())));
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === "complete") resolve();
      else window.addEventListener("load", () => resolve(), { once: true });
    });
    let cancelled = false;
    void (async () => {
      await Promise.all([wait(MIN_TIME), Promise.race([loaded, wait(MAX_TIME)])]);
      if (cancelled) return;
      setPhase("leaving");
      setLoaded();
      await new Promise((resolve) => setTimeout(resolve, EXIT_TIME));
      if (!cancelled) setPhase("gone");
    })();
    return () => {
      cancelled = true;
    };
  }, [setLoaded]);

  if (phase === "gone") return null;
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`preloader ${phase === "leaving" ? "preloader-done" : ""}`}
    >
      <noscript>
        <style>{".preloader{display:none!important}"}</style>
      </noscript>
      <div aria-hidden className="aurora" />
      <SpeedLines />
      <div className="relative w-[min(70vw,22rem)]">
        <Image src={logo} alt="" sizes="352px" loading="eager" className="preloader-logo h-auto w-full" />
        <div className="mt-8 h-1.5 -skew-x-[30deg] overflow-hidden rounded-sm bg-white/15">
          <div className="preloader-bar h-full bg-linear-to-r from-orange-500 to-gold-400" />
        </div>
      </div>
    </div>
  );
}
