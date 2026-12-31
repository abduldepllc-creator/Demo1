"use client";

import { CookingPot, House, Shirt, Smartphone, Store, Truck, Volleyball } from "lucide-react";
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { useUi } from "@/stores/ui";
import { SpeedLines } from "./speed-lines";

/** The story takes this long, so it is never cut off. */
const MIN_TIME = 1900;
const MAX_TIME = 4000;
const EXIT_TIME = 650;

const goods = [
  { icon: Shirt, from: "-5.5rem", turn: "-40deg", color: "bg-orange-500" },
  { icon: CookingPot, from: "5rem", turn: "35deg", color: "bg-gold-400" },
  { icon: Volleyball, from: "-3rem", turn: "-90deg", color: "bg-white" },
  { icon: Smartphone, from: "3.5rem", turn: "30deg", color: "bg-orange-400" },
];

const steps = ["Choose", "Order", "At your door"];

/** What the shop does, in two seconds: products drop into the bag, the van takes
 *  them from the shop to the house. Shown on each full page load, until the
 *  page has loaded. Moving between pages does not show it again.
 *  Drawn without any picture files, so it is there from the first moment. */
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
    // The story starts when the page is first drawn, which is later on a slow connection.
    const drawn = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
    let cancelled = false;
    void (async () => {
      await Promise.all([wait(drawn + MIN_TIME), Promise.race([loaded, wait(drawn + MAX_TIME)])]);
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
      <div aria-hidden className="relative flex w-[min(86vw,26rem)] flex-col items-center text-white">
        <div className="relative h-56 w-52">
          <span className="preloader-glow" />
          <svg viewBox="0 0 208 224" className="preloader-bag absolute inset-0 size-full">
            <path
              d="M68 92V66a36 36 0 0 1 72 0v26"
              fill="none"
              stroke="var(--color-gold-400)"
              strokeWidth="9"
              strokeLinecap="round"
            />
          </svg>
          {goods.map(({ icon: Icon, from, turn, color }, index) => (
            <span
              key={from}
              className={`preloader-good ${color}`}
              style={
                {
                  "--from": from,
                  "--turn": turn,
                  animationDelay: `${0.2 + index * 0.22}s`,
                } as React.CSSProperties
              }
            >
              <Icon className="size-7" />
            </span>
          ))}
          <svg viewBox="0 0 208 224" className="preloader-bag absolute inset-0 size-full">
            <defs>
              <linearGradient id="preloader-arm" x1="1" y1="0" x2="0" y2="1">
                <stop stopColor="var(--color-gold-400)" />
                <stop offset="0.6" stopColor="var(--color-orange-500)" />
              </linearGradient>
              <clipPath id="preloader-front">
                <path d="M32 88h144l14 116a14 14 0 0 1-14 16H32a14 14 0 0 1-14-16z" />
              </clipPath>
            </defs>
            <g clipPath="url(#preloader-front)">
              <path d="M0 80h208v144H0z" fill="#fff" />
              {/* The arm of the K. */}
              <path d="M160 80h60v52L92 224H18z" fill="url(#preloader-arm)" />
            </g>
            <text
              x="104"
              y="176"
              textAnchor="middle"
              fontSize="58"
              fontStyle="italic"
              fontWeight="600"
              className="font-display"
              fill="var(--color-navy-900)"
              stroke="#fff"
              strokeWidth="7"
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              K&amp;K
            </text>
          </svg>
        </div>

        <p className="preloader-words mt-6 text-center font-display text-3xl font-semibold italic sm:text-4xl">
          <span>Shop smart.</span> <span className="text-orange-500">Shop better.</span>
        </p>

        <div className="mt-8 flex w-full items-center gap-3">
          <Store className="size-7 shrink-0 text-gold-400" />
          <div className="relative h-1.5 flex-1 rounded-full bg-white/15">
            <div className="preloader-road h-full rounded-full bg-linear-to-r from-orange-500 to-gold-400" />
            <div className="preloader-van">
              <Truck className="absolute bottom-1 left-0 size-8 -translate-x-full text-white" />
            </div>
          </div>
          <House className="preloader-house size-7 shrink-0 text-gold-400" />
        </div>
        <ol className="mt-3 flex w-full justify-between text-sm font-semibold">
          {steps.map((step, index) => (
            <li key={step} className="preloader-step" style={{ animationDelay: `${0.35 + index * 0.6}s` }}>
              {step}
            </li>
          ))}
        </ol>
      </div>
      <span className="sr-only">{site.name} is loading</span>
    </div>
  );
}
