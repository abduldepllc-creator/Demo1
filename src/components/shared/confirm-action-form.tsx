"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Modal, type ModalTone } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import type { FormState } from "@/lib/forms";

/**
 * A destructive action behind a themed confirmation modal. The trigger button
 * opens the modal; the modal's form submits the Server Action directly
 * (no wrapper), so it is part of the page HTML. Works for any
 * (prev, formData) action.
 */
export function ConfirmActionForm({
  action,
  fields,
  label,
  title,
  confirmLabel = "Yes, delete",
  warning,
  tone = "danger",
  size = "sm",
  triggerVariant = "danger-outline",
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Record<string, string>;
  /** Text of the button that opens the modal. */
  label: string;
  /** Modal title; defaults to the button label without a trailing "…". */
  title?: string;
  confirmLabel?: string;
  warning: string;
  tone?: ModalTone;
  size?: "sm" | "md";
  triggerVariant?: ButtonVariant;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const [open, setOpen] = useState(false);

  // Close after success (state adjusted during render), toast in an effect.
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setOpen(false);
  }
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);

  return (
    <>
      <Button type="button" size={size} variant={triggerVariant} onClick={() => setOpen(true)}>
        <Trash2 className="size-3.5" aria-hidden /> {label}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        tone={tone}
        title={title ?? `${label.replace(/…$/, "")}?`}
        description={warning}
      >
        <form action={formAction} className="space-y-4">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {state.error ? <Alert tone="error">{state.error}</Alert> : null}
          {/* Also rendered for no-JavaScript responses. */}
          {state.ok && state.message ? <p className="sr-only">{state.message}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={tone === "danger" ? "danger" : "primary"}
              disabled={pending}
            >
              {pending ? "Working…" : confirmLabel}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
