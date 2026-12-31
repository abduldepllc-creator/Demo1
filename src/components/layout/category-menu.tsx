"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CategoryNode } from "@/types";

/** Desktop menu with every category. Columns wrap, so it grows with the catalogue. */
export function CategoryMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="category-menu"
        onClick={() => setOpen((value) => !value)}
        className="mr-2 flex h-9 items-center gap-2 rounded-lg bg-navy-900 px-4 text-[0.95rem] font-semibold text-white hover:bg-navy-700"
      >
        All categories
        <ChevronDown aria-hidden className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          id="category-menu"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
          className="animate-rise absolute top-[calc(100%+0.5rem)] left-0 max-h-[70vh] w-[min(56rem,90vw)] columns-3 gap-8 overflow-y-auto rounded-xl border border-line bg-white p-6 shadow-xl"
        >
          {categories.map((category) => (
            <div key={category.id} className="mb-6 break-inside-avoid">
              <Link href={`/category/${category.slug}`} className="font-semibold hover:text-navy-700">
                {category.name}
              </Link>
              {category.children.length > 0 && (
                <ul className="mt-1.5">
                  {category.children.map((child) => (
                    <li key={child.id}>
                      <Link
                        href={`/category/${child.slug}`}
                        className="block py-1 text-muted hover:text-navy-700"
                      >
                        {child.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
