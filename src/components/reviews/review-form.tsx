"use client";

import { Star } from "lucide-react";
import { useActionState } from "react";
import { sendReview, type ReviewState } from "@/actions/engage";
import { FormField } from "@/components/ui/form-field";

export function ReviewForm({ slug }: { slug: string }) {
  const initial: ReviewState = { values: { slug, name: "", rating: "", comment: "", phone: "" } };
  const [state, action, pending] = useActionState(sendReview, initial);
  if (state.sent) {
    return (
      <p role="status" className="animate-rise rounded-2xl bg-surface p-6">
        <strong>Thank you for your review.</strong> It appears here after we have checked it.
      </p>
    );
  }
  const { values, fields } = state;
  return (
    <form action={action} noValidate className="grid gap-4 rounded-2xl bg-surface p-6 sm:grid-cols-2">
      <input type="hidden" name="slug" value={slug} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <fieldset className="sm:col-span-2">
        <legend className="font-medium">Your rating</legend>
        {/* Written from 5 to 1 so the CSS can colour the stars before the chosen one. */}
        <div className="mt-1 flex w-fit flex-row-reverse">
          {[5, 4, 3, 2, 1].map((n) => (
            <label
              key={n}
              className="peer cursor-pointer p-1 text-muted/40 transition peer-hover:text-gold-400 peer-has-checked:text-gold-400 hover:scale-115 hover:text-gold-400 has-checked:text-gold-400 has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="rating"
                value={n}
                defaultChecked={values.rating === String(n)}
                className="sr-only"
              />
              <Star aria-hidden className="size-8" fill="currentColor" />
              <span className="sr-only">
                {n} {n === 1 ? "star" : "stars"}
              </span>
            </label>
          ))}
        </div>
        {fields?.rating && <p className="text-sm text-danger">{fields.rating}</p>}
      </fieldset>
      <FormField label="Name" name="name" error={fields?.name}>
        {(field) => <input {...field} autoComplete="name" defaultValue={values.name} />}
      </FormField>
      <FormField
        label="Phone used for the order"
        name="phone"
        optional
        error={fields?.phone}
        hint="Marks you as a buyer. We do not store it."
      >
        {(field) => <input {...field} type="tel" autoComplete="tel" defaultValue={values.phone} />}
      </FormField>
      <FormField label="Review" name="comment" error={fields?.comment} className="sm:col-span-2">
        {(field) => <textarea {...field} rows={4} defaultValue={values.comment} />}
      </FormField>
      {state.error && (
        <p role="alert" className="text-danger sm:col-span-2">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-dark sm:justify-self-start">
        {pending ? "Sending…" : "Send review"}
      </button>
    </form>
  );
}
