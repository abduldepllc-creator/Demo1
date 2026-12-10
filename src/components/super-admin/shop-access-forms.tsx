"use client";

import { Ban, PlayCircle, Trash2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import {
  deleteShopAction,
  reactivateShopAction,
  suspendShopAction,
} from "@/actions/super-admin/shops";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import type { FormState } from "@/lib/forms";
import type { ShopStatus } from "@/types/models";

type Dialog = "suspend" | "reactivate" | "delete" | null;

/**
 * Suspend / reactivate / delete a shop, each behind a themed confirmation
 * modal. This component stays mounted while the shop's status flips, so it
 * owns all three action states and can show a toast when one succeeds.
 * The Server Actions are passed to the forms directly (no wrapper).
 */
export function ShopAccessActions({
  shop,
}: {
  shop: {
    id: string;
    name: string;
    slug: string;
    status: ShopStatus;
    staffCount: number;
    productCount: number;
    salesCount: number;
  };
}) {
  const [open, setOpen] = useState<Dialog>(null);
  const [suspendState, suspend, suspending] = useActionState<FormState, FormData>(
    suspendShopAction,
    {},
  );
  const [reactivateState, reactivate, reactivating] = useActionState<FormState, FormData>(
    reactivateShopAction,
    {},
  );
  const [deleteState, remove, deleting] = useActionState<FormState, FormData>(deleteShopAction, {});
  const [typed, setTyped] = useState("");

  // Close the modal once an action succeeds (state adjusted during render).
  const [seen, setSeen] = useState({ suspendState, reactivateState });
  if (seen.suspendState !== suspendState || seen.reactivateState !== reactivateState) {
    setSeen({ suspendState, reactivateState });
    if (suspendState.ok || reactivateState.ok) setOpen(null);
  }

  // Toasts are an external system, so they belong in effects.
  useEffect(() => {
    if (suspendState.ok && suspendState.message) toast.success(suspendState.message);
  }, [suspendState]);
  useEffect(() => {
    if (reactivateState.ok && reactivateState.message) toast.success(reactivateState.message);
  }, [reactivateState]);

  const close = () => {
    setOpen(null);
    setTyped("");
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {shop.status === "active" ? (
          <Button variant="warning-outline" onClick={() => setOpen("suspend")}>
            <Ban className="size-4" aria-hidden /> Suspend shop
          </Button>
        ) : (
          <Button variant="success" onClick={() => setOpen("reactivate")}>
            <PlayCircle className="size-4" aria-hidden /> Reactivate shop
          </Button>
        )}
        <Button variant="danger-outline" onClick={() => setOpen("delete")}>
          <Trash2 className="size-4" aria-hidden /> Delete
        </Button>
      </div>

      {shop.status === "active" ? (
        <Modal
          open={open === "suspend"}
          onClose={close}
          tone="warning"
          title={`Suspend ${shop.name}?`}
          description="Access is blocked immediately. No data is deleted, and you can reactivate the shop at any time."
        >
          <form action={suspend} className="space-y-4" noValidate>
            <input type="hidden" name="shopId" value={shop.id} />
            <ul className="space-y-1.5 rounded-lg bg-amber-50/60 p-3 text-sm text-amber-900">
              <li>• All {shop.staffCount} staff accounts are signed out of the shop.</li>
              <li>• The till stops accepting sales.</li>
              <li>• The database refuses every request from this shop.</li>
            </ul>
            {suspendState.error ? <Alert tone="error">{suspendState.error}</Alert> : null}
            <Field
              id="reason"
              label="Reason"
              error={suspendState.fieldErrors?.reason}
              hint="Recorded in the activity log"
            >
              <Input
                {...fieldAria("reason", suspendState.fieldErrors?.reason)}
                placeholder="e.g. Payment overdue"
              />
            </Field>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="warning" disabled={suspending}>
                {suspending ? "Suspending…" : "Suspend shop"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : (
        <Modal
          open={open === "reactivate"}
          onClose={close}
          tone="success"
          title={`Reactivate ${shop.name}?`}
          description="All of the shop's users can sign in and sell again straight away."
        >
          <form action={reactivate} className="space-y-4" noValidate>
            <input type="hidden" name="shopId" value={shop.id} />
            {reactivateState.error ? <Alert tone="error">{reactivateState.error}</Alert> : null}
            <Field id="reason" label="Note (optional)" error={reactivateState.fieldErrors?.reason}>
              <Input
                {...fieldAria("reason", reactivateState.fieldErrors?.reason)}
                placeholder="e.g. Payment received"
              />
            </Field>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="success" disabled={reactivating}>
                {reactivating ? "Reactivating…" : "Reactivate shop"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <Modal
        open={open === "delete"}
        onClose={close}
        tone="danger"
        title={`Delete ${shop.name}?`}
        description={
          <>
            This permanently deletes the shop and <strong>everything</strong> in it. It cannot be
            undone. Consider suspending instead.
          </>
        }
      >
        <form action={remove} className="space-y-4" noValidate>
          <input type="hidden" name="shopId" value={shop.id} />
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Staff", shop.staffCount],
              ["Products", shop.productCount],
              ["Sales (30d)", shop.salesCount],
            ].map(([label, n]) => (
              <div
                key={label}
                className="rounded-lg bg-rose-50 px-2 py-2 ring-1 ring-rose-100 ring-inset"
              >
                <dd className="text-lg font-semibold text-rose-700 tabular-nums">{n}</dd>
                <dt className="text-xs text-rose-600">{label}</dt>
              </div>
            ))}
          </dl>
          {deleteState.error ? <Alert tone="error">{deleteState.error}</Alert> : null}
          <Field
            id="confirmSlug"
            label={`Type "${shop.slug}" to confirm`}
            error={deleteState.fieldErrors?.confirmSlug}
          >
            <Input
              {...fieldAria("confirmSlug", deleteState.fieldErrors?.confirmSlug)}
              value={typed}
              onChange={(ev) => setTyped(ev.target.value)}
              autoComplete="off"
              className="font-mono"
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={deleting || typed !== shop.slug}>
              {deleting ? "Deleting…" : "Delete shop permanently"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
