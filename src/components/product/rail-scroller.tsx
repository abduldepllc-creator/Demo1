"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";

const arrow =
  "absolute top-[38%] z-20 hidden size-12 items-center justify-center rounded-full bg-white text-navy-900 opacity-0 shadow-lg transition group-hover/rail:opacity-100 hover:bg-orange-500 focus-visible:opacity-100 lg:flex";

/** The moving part of a row of products. The cards come from the server. */
export function RailScroller({ label, children }: { label: string; children: React.ReactNode }) {
  const rail = useRef<HTMLUListElement>(null);
  const move = (direction: 1 | -1) =>
    rail.current?.scrollBy({ left: direction * rail.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="group/rail relative">
      <ul ref={rail} aria-label={label} className="rail">
        {children}
      </ul>
      <button type="button" aria-label="Scroll back" onClick={() => move(-1)} className={`${arrow} -left-4`}>
        <ChevronLeft aria-hidden />
      </button>
      <button type="button" aria-label="Scroll on" onClick={() => move(1)} className={`${arrow} -right-4`}>
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}
