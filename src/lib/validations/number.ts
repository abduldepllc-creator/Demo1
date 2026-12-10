import { z } from "zod";

/**
 * A required number from a form field.
 *
 * `z.coerce.number()` alone turns an empty field into 0 (`Number("") === 0`),
 * so a forgotten price, cash count or stock count would silently save as 0.
 * Here an empty or missing value is refused with `message` instead.
 */
export function requiredNumber(message: string) {
  return z.preprocess(
    (v) =>
      v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? undefined : v,
    z.coerce.number({ message }).refine(Number.isFinite, message),
  );
}
