"use client";

import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Store, UserRound } from "lucide-react";
import { useActionState, useState } from "react";
import { signIn, type SignInState } from "@/actions/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils/cn";
import type { AppRole } from "@/types/models";

export type DemoAccount = { roleKey: AppRole; role: string; email: string; shop: string | null };

type LoginFormProps = {
  /** Page the user originally asked for (from ?next=). Validated on the server. */
  next?: string;
  /** Shown only in mock mode, so testers can sign in with one click. */
  demoAccounts?: readonly DemoAccount[];
  demoPassword?: string;
};

const ROLE_STYLE: Record<AppRole, { icon: typeof ShieldCheck; color: string }> = {
  super_admin: { icon: ShieldCheck, color: "bg-brand-50 text-brand-600 ring-brand-100" },
  shop_admin: { icon: Store, color: "bg-emerald-50 text-emerald-600 ring-emerald-100" },
  cashier: { icon: UserRound, color: "bg-amber-50 text-amber-600 ring-amber-100" },
};

export function LoginForm({ next, demoAccounts, demoPassword }: LoginFormProps) {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(signIn, {});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // After a failed attempt, show the email that was submitted.
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.email !== undefined) setEmail(state.email);
    setPassword("");
  }

  return (
    <div className="space-y-8">
      <form action={formAction} className="space-y-5" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {state.error ? <Alert tone="error">{state.error}</Alert> : null}

        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={state.fieldErrors?.email ? true : undefined}
              aria-describedby={state.fieldErrors?.email ? "email-error" : undefined}
              className="h-11 pl-10"
            />
          </div>
          {state.fieldErrors?.email ? (
            <p id="email-error" className="text-sm text-rose-600">
              {state.fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={state.fieldErrors?.password ? true : undefined}
              aria-describedby={state.fieldErrors?.password ? "password-error" : undefined}
              className="h-11 pr-11 pl-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {state.fieldErrors?.password ? (
            <p id="password-error" className="text-sm text-rose-600">
              {state.fieldErrors.password}
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? (
            "Signing in…"
          ) : (
            <>
              Sign in <ArrowRight className="size-4" aria-hidden />
            </>
          )}
        </Button>
      </form>

      {demoAccounts && demoAccounts.length > 0 && demoPassword ? (
        <section
          aria-labelledby="demo-title"
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="demo-title" className="text-sm font-semibold text-slate-900">
              Demo mode: try an account
            </h2>
            <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs text-slate-600 ring-1 ring-slate-200">
              {demoPassword}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Click one to fill in the form.</p>
          <ul className="mt-3 grid gap-1.5">
            {demoAccounts.map((account) => {
              const { icon: Icon, color } = ROLE_STYLE[account.roleKey];
              const selected = email === account.email;
              return (
                <li key={account.email}>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(account.email);
                      setPassword(demoPassword);
                    }}
                    aria-pressed={selected}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg border bg-white px-3 py-2 text-left transition-colors",
                      selected
                        ? "border-brand-300 ring-brand-500/15 ring-2"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50",
                    )}
                  >
                    <span className={cn("rounded-md p-1.5 ring-1 ring-inset", color)}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">
                        {account.role}
                        {account.shop ? (
                          <span className="font-normal text-slate-500"> · {account.shop}</span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-slate-500">{account.email}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
