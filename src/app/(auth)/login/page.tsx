import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm, type DemoAccount } from "@/components/auth/login-form";
import { isMockMode } from "@/config/env";
import { ROLE_LABELS } from "@/constants/roles";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/mock";

export const metadata: Metadata = { title: "Sign in · Multi-Tenant POS" };

// Built on the server; only these few strings reach the browser, never the mock data file.
const demoAccounts: DemoAccount[] | undefined = isMockMode
  ? DEMO_ACCOUNTS.map((a) => ({ email: a.email, role: ROLE_LABELS[a.role], shop: a.shop }))
  : undefined;
const demoPassword = isMockMode ? DEMO_PASSWORD : undefined;

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="text-lg font-semibold text-slate-900">Sign in</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">
        Use the account your administrator gave you.
      </p>

      {/* ?next= is request data, so under Cache Components it must sit inside <Suspense>. */}
      <Suspense fallback={<LoginForm demoAccounts={demoAccounts} demoPassword={demoPassword} />}>
        <LoginFormWithNext searchParams={searchParams} />
      </Suspense>

      <p className="mt-6 text-center text-sm">
        <Link href="/forgot-password" className="text-slate-600 underline-offset-4 hover:underline">
          Forgot your password?
        </Link>
      </p>
    </>
  );
}

async function LoginFormWithNext({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next } = await searchParams;
  return (
    <LoginForm
      next={typeof next === "string" ? next : undefined}
      demoAccounts={demoAccounts}
      demoPassword={demoPassword}
    />
  );
}
