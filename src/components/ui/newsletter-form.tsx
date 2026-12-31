"use client";

import { useActionState } from "react";
import { joinNewsletter } from "@/actions/engage";

export function NewsletterForm({ button = "Subscribe", dark = false }: { button?: string; dark?: boolean }) {
  const [state, action, pending] = useActionState(joinNewsletter, {});
  if (state.done) {
    return (
      <p role="status" className="animate-rise font-semibold">
        You are on the list. Thank you!
      </p>
    );
  }
  return (
    <form action={action} noValidate className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Your email"
          aria-label="Your email"
          aria-invalid={state.message ? true : undefined}
          className="field sm:flex-1"
        />
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
        <button type="submit" disabled={pending} className={`btn ${dark ? "btn-dark" : "btn-primary"}`}>
          {pending ? "Sending…" : button}
        </button>
      </div>
      {state.message && (
        <p role="alert" className="mt-2 text-sm font-medium">
          {state.message}
        </p>
      )}
    </form>
  );
}
