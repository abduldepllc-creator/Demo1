import { ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignOutButton } from "@/components/layout/user-menu";
import { LOGIN_PATH, ROLE_HOME } from "@/constants/routes";
import { getSessionUser } from "@/lib/auth/dal";
import { ACCESS_PROBLEM_MESSAGES, getAccessProblem } from "@/lib/auth/types";

export const metadata: Metadata = { title: "Access denied · Multi-Tenant POS" };

export default function UnauthorizedPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <ShieldAlert className="mx-auto size-10 text-amber-500" aria-hidden />
        <h1 className="mt-3 text-lg font-semibold text-slate-900">Access denied</h1>
        <Suspense
          fallback={<div className="mx-auto mt-3 h-10 w-64 animate-pulse rounded bg-slate-100" />}
        >
          <Details />
        </Suspense>
      </div>
    </main>
  );
}

// The ?reason= in the URL is only a hint; the real state is re-checked here.
async function Details() {
  const user = await getSessionUser();
  if (!user) redirect(LOGIN_PATH);

  const problem = getAccessProblem(user);

  return (
    <>
      <p className="mt-2 text-sm text-slate-600">
        {problem
          ? ACCESS_PROBLEM_MESSAGES[problem]
          : "Your account does not have permission to open that page."}
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        {problem ? null : (
          <Link
            href={ROLE_HOME[user.role]}
            className="inline-flex h-10 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            Go to my home page
          </Link>
        )}
        <SignOutButton />
      </div>
    </>
  );
}
