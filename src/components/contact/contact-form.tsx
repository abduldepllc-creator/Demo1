"use client";

import { useActionState } from "react";
import { submitContact, type ContactState } from "@/actions/contact";
import { FormField } from "@/components/ui/form-field";

const initial: ContactState = { values: { name: "", phone: "", email: "", message: "" } };

export function ContactForm() {
  const [state, action, pending] = useActionState(submitContact, initial);
  if (state.sent) {
    return (
      <p role="status" className="rounded-2xl bg-surface p-8 text-lg">
        <strong>Message sent.</strong> We will reply on the phone number you gave us.
      </p>
    );
  }
  return (
    <form action={action} noValidate className="grid gap-5 sm:grid-cols-2">
      <FormField label="Full name" name="name" error={state.fields?.name}>
        {(field) => <input {...field} autoComplete="name" defaultValue={state.values.name} />}
      </FormField>
      <FormField label="Mobile number" name="phone" error={state.fields?.phone}>
        {(field) => (
          <input
            {...field}
            type="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            defaultValue={state.values.phone}
          />
        )}
      </FormField>
      <FormField label="Email" name="email" optional error={state.fields?.email} className="sm:col-span-2">
        {(field) => <input {...field} type="email" autoComplete="email" defaultValue={state.values.email} />}
      </FormField>
      <FormField label="Message" name="message" error={state.fields?.message} className="sm:col-span-2">
        {(field) => <textarea {...field} rows={5} defaultValue={state.values.message} />}
      </FormField>
      <div className="hidden" aria-hidden>
        <input name="website" tabIndex={-1} autoComplete="off" aria-label="Leave empty" />
      </div>
      {state.error && (
        <p role="alert" className="font-medium text-danger sm:col-span-2">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-dark sm:justify-self-start">
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
