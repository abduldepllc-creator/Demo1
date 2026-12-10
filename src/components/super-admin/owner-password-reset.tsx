"use client";

import { Check, Copy, KeyRound } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { resetOwnerPasswordAction } from "@/actions/super-admin/shops";
import { PasswordInput } from "@/components/shared/password-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import type { FormState } from "@/lib/forms";

/**
 * "Reset password" for a shop owner (Shop Admin) who forgot theirs.
 *
 * The Super Admin types or generates a new password; after it is saved the
 * modal shows it once (from what was typed here: the server never sends a
 * password back) so it can be copied and handed to the owner securely.
 * The Server Action is passed to the form directly (works without JS).
 */
export function OwnerPasswordReset({
  shopId,
  owner,
}: {
  shopId: string;
  owner: { id: string; name: string; email: string };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    resetOwnerPasswordAction,
    {},
  );
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState(false);
  // A result stays "dismissed" once the modal is closed, so reopening starts fresh.
  const [dismissed, setDismissed] = useState<FormState | null>(null);
  const current = state === dismissed ? {} : state;

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);

  const close = () => {
    setOpen(false);
    setDismissed(state);
    setPassword("");
    setCopied(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      // Clipboard blocked (e.g. not HTTPS): the password is still visible to copy by hand.
    }
  };

  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <KeyRound className="size-3.5" aria-hidden /> Reset password
      </Button>

      <Modal
        open={open}
        onClose={close}
        tone={current.ok ? "success" : "brand"}
        title={current.ok ? "Password changed" : `Reset password for ${owner.name}?`}
        description={
          current.ok
            ? `${owner.name} can sign in with this password right away. Their old password no longer works.`
            : `Sets a new password for ${owner.email}. Their old password stops working immediately.`
        }
      >
        {current.ok ? (
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-slate-700">New password</p>
              <div className="mt-1.5 flex items-center gap-2">
                <code className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm break-all text-slate-900">
                  {password}
                </code>
                <Button variant="secondary" onClick={copy}>
                  {copied ? (
                    <Check className="size-4 text-emerald-600" aria-hidden />
                  ) : (
                    <Copy className="size-4" aria-hidden />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Shown only now. Share it privately (not in a group chat), and ask the owner to keep
                it safe.
              </p>
            </div>
            <div className="flex justify-end">
              <Button onClick={close}>Done</Button>
            </div>
          </div>
        ) : (
          <form action={action} className="space-y-4" noValidate>
            <input type="hidden" name="shopId" value={shopId} />
            <input type="hidden" name="ownerId" value={owner.id} />
            {current.error ? <Alert tone="error">{current.error}</Alert> : null}
            <PasswordInput
              id={`password-${owner.id}`}
              name="password"
              label="New password"
              error={current.fieldErrors?.password}
              value={password}
              onChange={setPassword}
            />
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Set new password"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
