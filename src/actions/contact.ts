"use server";

import { sendContactMessage } from "@/lib/data/orders";
import { contactSchema, formValues, toFieldErrors, type FieldErrors } from "@/lib/validation";

export type ContactState = {
  values: { name: string; phone: string; email: string; message: string };
  fields?: FieldErrors;
  error?: string;
  sent?: boolean;
};

export async function submitContact(_: ContactState, form: FormData): Promise<ContactState> {
  const values = formValues(form, ["name", "phone", "email", "message"]);
  // People never see this field; only bots fill it in.
  if (form.get("website")) return { values, sent: true };

  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) return { values, fields: toFieldErrors(parsed.error) };
  try {
    await sendContactMessage(parsed.data);
    return { values, sent: true };
  } catch (error) {
    console.error("Contact message failed:", error);
    return { values, error: "Your message was not sent. Please try again." };
  }
}
