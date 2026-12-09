"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/forms";

/**
 * A destructive action behind a two-step button: the first click asks for
 * confirmation, the second submits. Works for any (prev, formData) action.
 */
export function ConfirmActionForm({
  action,
  fields,
  label,
  confirmLabel = "Yes, delete",
  warning,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Record<string, string>;
  label: string;
  confirmLabel?: string;
  warning: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const [confirming, setConfirming] = useState(false);

  return (
    <form action={formAction} className="space-y-2">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.ok && state.message ? <Alert tone="info">{state.message}</Alert> : null}
      {confirming ? (
        <div className="space-y-2">
          <p className="text-sm text-red-700">{warning}</p>
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={pending}
              className="bg-red-600 hover:bg-red-700 focus-visible:outline-red-600"
            >
              {pending ? "Working…" : confirmLabel}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="text-red-700"
          onClick={() => setConfirming(true)}
        >
          {label}
        </Button>
      )}
    </form>
  );
}
