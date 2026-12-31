"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

/** A side panel or a centred window. Built on <dialog>, so focus and the Escape key just work. */
export function Drawer({
  open,
  onClose,
  title,
  side,
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  side: "left" | "right" | "center";
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        // The Escape key asks first, so a form can keep unsaved work.
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (!open) return;
        ref.current?.showModal();
        onClose();
      }}
      onClick={(event) => {
        // A click on the dialog itself is a click on the dark area around it.
        if (event.target === ref.current) onClose();
      }}
      className={`drawer drawer-${side} ${className}`}
    >
      {open && (
        <div className={`flex flex-col ${side === "center" ? "max-h-[92dvh]" : "h-full"}`}>
          <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5">
            <h2 className="text-xl font-semibold">{title}</h2>
            <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
              <X aria-hidden className="size-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
