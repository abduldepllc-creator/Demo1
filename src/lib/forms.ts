import type { z } from "zod";
import { z as zod } from "zod";
import { UserError } from "./errors";

/** Result returned by form Server Actions to useActionState. */
export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Submitted values, echoed back so the form keeps them after an error. */
  values?: Record<string, string>;
};

/** Plain-text form values (never passwords) to refill a form after an error. */
export function echoValues(formData: FormData, omit: string[] = []): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$") && !omit.includes(key)) {
      values[key] = value;
    }
  }
  return values;
}

/** First error message per field, for showing next to form inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const flat = zod.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
  return Object.fromEntries(
    Object.entries(flat)
      .filter(([, messages]) => messages && messages.length > 0)
      .map(([field, messages]) => [field, messages![0]]),
  );
}

/** UserError → form message. Anything else is a bug and is re-thrown. */
export function toFormError(error: unknown, values?: Record<string, string>): FormState {
  if (error instanceof UserError) {
    return error.field
      ? { fieldErrors: { [error.field]: error.message }, values }
      : { error: error.message, values };
  }
  throw error;
}

/**
 * Checkbox inputs send "on" when ticked and NOTHING when unticked, so the
 * field must be optional: a missing field means false.
 */
export const checkbox = zod
  .enum(["on", "true", "false"])
  .optional()
  .transform((v) => v === "on" || v === "true");
