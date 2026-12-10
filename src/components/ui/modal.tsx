"use client";

import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

const tones = {
  danger: { icon: ShieldAlert, ring: "bg-rose-50 text-rose-600 ring-rose-100" },
  warning: { icon: AlertTriangle, ring: "bg-amber-50 text-amber-600 ring-amber-100" },
  success: { icon: CheckCircle2, ring: "bg-emerald-50 text-emerald-600 ring-emerald-100" },
  brand: { icon: Info, ring: "bg-brand-50 text-brand-600 ring-brand-100" },
} as const;

export type ModalTone = keyof typeof tones;

/**
 * Accessible modal built on the native <dialog> element: no library needed.
 * showModal() gives focus trapping, Esc to close and an inert background for
 * free. Clicking the backdrop also closes it.
 *
 * The content is always rendered (hidden while closed), so any form inside it
 * is part of the page HTML.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  tone = "brand",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  tone?: ModalTone;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const Icon = tones[tone].icon;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        // A click on the <dialog> element itself (not its content) is the backdrop.
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="modal-title"
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-left shadow-2xl",
        "backdrop:bg-slate-950/50 backdrop:backdrop-blur-[2px]",
        "open:animate-dialog-in",
      )}
    >
      <div className="relative p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="size-4" />
        </button>
        <div className="flex items-start gap-4">
          <span className={cn("shrink-0 rounded-full p-2.5 ring-4", tones[tone].ring)}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id="modal-title" className="pr-6 text-lg font-semibold text-slate-900">
              {title}
            </h2>
            {description ? <div className="mt-1 text-sm text-slate-600">{description}</div> : null}
          </div>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </dialog>
  );
}
