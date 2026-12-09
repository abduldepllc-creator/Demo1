"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isMockMode } from "@/config/env";
import { getPostLoginPath, LOGIN_PATH } from "@/constants/routes";
import {
  MOCK_SESSION_COOKIE,
  MOCK_SESSION_MAX_AGE_SECONDS,
  mockSessionCookieOptions,
  signMockSession,
} from "@/lib/auth/mock-session";
import { verifyMockCredentials } from "@/lib/auth/mock-users";
import { ACCESS_PROBLEM_MESSAGES, getAccessProblem, type SessionUser } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { signInSchema } from "@/lib/validations/auth";

export type SignInState = {
  error?: string;
  fieldErrors?: { email?: string; password?: string };
  /** Echoed back so the email field keeps its value after an error. */
  email?: string;
};

// One message for wrong email AND wrong password, so the form does not reveal
// which email addresses have accounts.
const INVALID_CREDENTIALS = "Invalid email or password.";

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });

  const rawEmail = String(formData.get("email") ?? "");

  if (!parsed.success) {
    const errors = z.flattenError(parsed.error).fieldErrors;
    return {
      email: rawEmail,
      fieldErrors: { email: errors.email?.[0], password: errors.password?.[0] },
    };
  }

  const { email, password, next } = parsed.data;
  let user: SessionUser | null;

  if (isMockMode) {
    user = verifyMockCredentials(email, password);
    if (!user) return { email, error: INVALID_CREDENTIALS };
  } else {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) return { email, error: INVALID_CREDENTIALS };

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, is_active, shop:shops(id, name, status)")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profile) {
      await supabase.auth.signOut();
      return { email, error: "This account has not been set up yet. Contact your administrator." };
    }

    user = {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      isActive: profile.is_active,
      shop: profile.shop,
    };
  }

  // Valid password, but the account or shop is blocked: refuse the sign-in.
  const problem = getAccessProblem(user);
  if (problem) {
    if (!isMockMode) await (await createClient()).auth.signOut();
    return { email, error: ACCESS_PROBLEM_MESSAGES[problem] };
  }

  if (isMockMode) {
    const token = await signMockSession({
      sub: user.id,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + MOCK_SESSION_MAX_AGE_SECONDS,
    });
    (await cookies()).set(MOCK_SESSION_COOKIE, token, mockSessionCookieOptions());
  }

  // redirect() throws, so it must stay outside any try/catch.
  redirect(getPostLoginPath(user.role, next));
}

export async function signOut(): Promise<void> {
  if (isMockMode) {
    (await cookies()).delete(MOCK_SESSION_COOKIE);
  } else {
    await (await createClient()).auth.signOut();
  }
  redirect(LOGIN_PATH);
}
