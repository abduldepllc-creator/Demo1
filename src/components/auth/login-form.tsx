"use client";

import { useActionState, useState } from "react";
import { signIn, type SignInState } from "@/actions/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type DemoAccount = { role: string; email: string; shop: string | null };

type LoginFormProps = {
  /** Page the user originally asked for (from ?next=). Validated on the server. */
  next?: string;
  /** Shown only in mock mode, so testers can sign in with one click. */
  demoAccounts?: readonly DemoAccount[];
  demoPassword?: string;
};

export function LoginForm({ next, demoAccounts, demoPassword }: LoginFormProps) {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(signIn, {});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // After a failed attempt, show the email that was submitted.
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.email !== undefined) setEmail(state.email);
    setPassword("");
  }

  return (
    <div className="space-y-6">
      <form action={formAction} className="space-y-4" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {state.error ? <Alert tone="error">{state.error}</Alert> : null}

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={state.fieldErrors?.email ? true : undefined}
            aria-describedby={state.fieldErrors?.email ? "email-error" : undefined}
          />
          {state.fieldErrors?.email ? (
            <p id="email-error" className="text-sm text-red-600">
              {state.fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={state.fieldErrors?.password ? true : undefined}
            aria-describedby={state.fieldErrors?.password ? "password-error" : undefined}
          />
          {state.fieldErrors?.password ? (
            <p id="password-error" className="text-sm text-red-600">
              {state.fieldErrors.password}
            </p>
          ) : null}
        </div>

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {demoAccounts && demoAccounts.length > 0 && demoPassword ? (
        <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-medium text-amber-900">Demo mode: dummy accounts</p>
          <p className="mt-1 text-xs text-amber-800">
            Click an account to fill the form. Password for all:{" "}
            <code className="rounded bg-amber-100 px-1 font-mono">{demoPassword}</code>
          </p>
          <ul className="mt-3 space-y-1">
            {demoAccounts.map((account) => (
              <li key={account.email}>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(demoPassword);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-xs hover:bg-amber-100"
                >
                  <span className="truncate font-mono text-slate-800">{account.email}</span>
                  <span className="shrink-0 text-amber-900">
                    {account.role}
                    {account.shop ? ` · ${account.shop}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
