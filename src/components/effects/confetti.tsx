"use client";

import { useEffect } from "react";

/** One burst when an order has just been placed. */
export function Confetti() {
  useEffect(() => {
    if (!sessionStorage.getItem("kk-new-order")) return;
    sessionStorage.removeItem("kk-new-order");
    void import("canvas-confetti").then(({ default: confetti }) => {
      const colors = ["#ff7a00", "#f5b21a", "#0b3a93", "#0a1a44"];
      const burst = (angle: number, x: number) =>
        confetti({
          particleCount: 70,
          spread: 65,
          angle,
          origin: { x, y: 0.7 },
          colors,
          disableForReducedMotion: true,
        });
      void burst(60, 0);
      void burst(120, 1);
    });
  }, []);
  return null;
}
