"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { login } from "@/actions/admin";
import { FormField } from "@/components/ui/form-field";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState("");
  return (
    <form action={action} className="mt-8 space-y-5">
      <FormField label="Username" name="username">
        {(props) => (
          <input
            {...props}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            required
          />
        )}
      </FormField>
      <FormField label="Password" name="password">
        {(props) => (
          <span className="relative block">
            <input
              {...props}
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              required
              className="field pr-12"
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Hide password" : "Show password"}
              className="absolute top-0 right-0 flex size-11 items-center justify-center text-muted hover:text-ink"
            >
              {visible ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
            </button>
          </span>
        )}
      </FormField>
      {state.message && (
        <p role="alert" className="animate-rise rounded-lg bg-danger/10 px-4 py-3 font-medium text-danger">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary min-h-12 w-full">
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
