"use client";

import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Tiny toast notifications (no library). Call toast.success("…") from any
 * Client Component; <Toaster /> (in the root layout) shows them.
 */
type Tone = "success" | "error" | "info";
type ToastItem = { id: number; tone: Tone; message: string };

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const EMPTY: ToastItem[] = [];

function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

function show(tone: Tone, message: string) {
  const id = nextId++;
  items = [...items, { id, tone, message }];
  emit();
  window.setTimeout(() => dismiss(id), 5000);
}

export const toast = {
  success: (message: string) => show("success", message),
  error: (message: string) => show("error", message),
  info: (message: string) => show("info", message),
};

const style = {
  success: { icon: CheckCircle2, color: "text-emerald-600" },
  error: { icon: TriangleAlert, color: "text-rose-600" },
  info: { icon: Info, color: "text-brand-600" },
} as const;

export function Toaster() {
  const list = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => items,
    () => EMPTY,
  );

  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      {list.map((t) => {
        const Icon = style[t.tone].icon;
        return (
          <div
            key={t.id}
            className="animate-dialog-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg print:hidden"
          >
            <Icon className={cn("mt-0.5 size-5 shrink-0", style[t.tone].color)} aria-hidden />
            <p className="flex-1 text-sm text-slate-700">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
              className="rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
