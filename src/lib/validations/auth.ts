import { z } from "zod";

export const signInSchema = z.object({
  // Trim + lowercase first, then validate the cleaned value.
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address")),
  password: z.string().min(1, "Enter your password").max(200),
  next: z.string().max(500).optional(),
});

export type SignInInput = z.infer<typeof signInSchema>;
