/**
 * An error meant for the user (bad input, duplicate, limit reached, …).
 * Server Actions turn it into a form message. Any OTHER error is treated as
 * a bug: it is not caught, so Next.js logs it and shows the error page.
 */
export class UserError extends Error {
  constructor(
    message: string,
    /** Form field the message belongs to, if any. */
    readonly field?: string,
  ) {
    super(message);
    this.name = "UserError";
  }
}
