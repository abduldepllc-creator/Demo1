"use client";

import { Eye, EyeOff, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { generatePassword } from "@/lib/utils/password";

/**
 * Password field with show/hide and a "Generate" button. The value is
 * controlled by the parent so it can, for example, show the password again
 * after saving. Submitted under `name` (default: `id`).
 */
export function PasswordInput({
  id,
  name,
  label,
  error,
  value,
  onChange,
  hint = "At least 8 characters, with a letter and a number",
}: {
  id: string;
  name?: string;
  label: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Input
            {...fieldAria(id, error)}
            name={name ?? id}
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            value={value}
            onChange={(ev) => onChange(ev.target.value)}
            className="pr-10 font-mono"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            onChange(generatePassword());
            setVisible(true);
          }}
        >
          <Sparkles className="size-4" aria-hidden /> Generate
        </Button>
      </div>
    </Field>
  );
}
