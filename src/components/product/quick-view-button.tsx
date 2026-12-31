"use client";

import { Eye } from "lucide-react";
import { useUi } from "@/stores/ui";

/** Appears on hover. Phones open the product page instead. */
export function QuickViewButton({ slug, name }: { slug: string; name: string }) {
  const setQuickView = useUi((state) => state.setQuickView);
  return (
    <button
      type="button"
      aria-label={`Quick view of ${name}`}
      onClick={() => setQuickView(slug)}
      className="icon-btn hidden text-muted opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-white hover:text-navy-700 lg:inline-flex"
    >
      <Eye aria-hidden className="size-5" />
    </button>
  );
}
