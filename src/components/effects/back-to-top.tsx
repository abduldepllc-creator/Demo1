"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";

export function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 900);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      type="button"
      aria-label="Back to top"
      inert={!visible}
      onClick={() => window.scrollTo({ top: 0 })}
      className={`fixed bottom-20 left-4 z-20 flex size-11 items-center justify-center rounded-lg bg-navy-900 text-white shadow-lg transition duration-300 hover:bg-orange-500 hover:text-navy-950 lg:bottom-6 lg:left-6 ${visible ? "" : "translate-y-6 opacity-0"}`}
    >
      <ArrowUp aria-hidden className="size-5" />
    </button>
  );
}
