/**
 * Validated environment variables (PUBLIC values only, safe in the browser).
 * Server-only secrets are read in src/lib/supabase/admin.ts.
 *
 * Next.js only inlines NEXT_PUBLIC_* variables that are written out literally
 * as process.env.NEXT_PUBLIC_X, so each one is listed explicitly below.
 */
import { z } from "zod";

const schema = z
  .object({
    NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
    NEXT_PUBLIC_DATA_SOURCE: z.enum(["mock", "supabase"]).default("mock"),
    NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  })
  .refine(
    (env) =>
      env.NEXT_PUBLIC_DATA_SOURCE === "mock" ||
      (env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    {
      message:
        'NEXT_PUBLIC_DATA_SOURCE is "supabase" but NEXT_PUBLIC_SUPABASE_URL or ' +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing. Set them in .env.local " +
        '(see .env.example) or switch NEXT_PUBLIC_DATA_SOURCE back to "mock".',
    },
  );

// Empty strings in .env files mean "not set".
const blankToUndefined = (value: string | undefined) => (value === "" ? undefined : value);

const parsed = schema.safeParse({
  NEXT_PUBLIC_APP_URL: blankToUndefined(process.env.NEXT_PUBLIC_APP_URL),
  NEXT_PUBLIC_DATA_SOURCE: blankToUndefined(process.env.NEXT_PUBLIC_DATA_SOURCE),
  NEXT_PUBLIC_SUPABASE_URL: blankToUndefined(process.env.NEXT_PUBLIC_SUPABASE_URL),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: blankToUndefined(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ),
});

if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;

/** True while the app runs on dummy data (no Supabase project needed). */
export const isMockMode = env.NEXT_PUBLIC_DATA_SOURCE === "mock";

/** Supabase URL + publishable key. Throws a clear error in mock mode. */
export function getSupabasePublicConfig() {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (isMockMode || !url || !key) {
    throw new Error(
      'Supabase is not configured: NEXT_PUBLIC_DATA_SOURCE is "mock". ' +
        "Use the mock data layer, or connect Supabase (see README → Connecting Supabase).",
    );
  }
  return { url, key };
}
