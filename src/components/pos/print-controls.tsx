"use client";

import { Printer } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** "Print" button; with autoPrint the print dialog opens as soon as the receipt shows. */
export function PrintButton({ autoPrint = false }: { autoPrint?: boolean }) {
  useEffect(() => {
    if (!autoPrint) return;
    // Let the page paint first so the print preview is complete.
    const id = window.setTimeout(() => window.print(), 300);
    return () => window.clearTimeout(id);
  }, [autoPrint]);

  return (
    <Button onClick={() => window.print()} className="print:hidden">
      <Printer className="size-4" aria-hidden /> Print receipt
    </Button>
  );
}
