"use client";

import { Check, Copy, RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { cancelMyOrder } from "@/actions/orders";
import { fetchCartVariants } from "@/actions/cart";
import { Drawer } from "@/components/ui/drawer";
import { useCart } from "@/stores/cart";
import type { Order } from "@/types";

/** Puts everything that is still sold back into the cart. */
export function OrderAgain({ items }: { items: Order["items"] }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const wanted = items.filter((item) => item.variantId !== null);
  if (wanted.length === 0) return null;
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setMessage("");
            try {
              const found = await fetchCartVariants(wanted.map((item) => item.variantId!));
              const available = found.filter((variant) => variant.stock > 0);
              const { add } = useCart.getState();
              for (const variant of available) {
                add(variant, wanted.find((item) => item.variantId === variant.variantId)!.quantity);
              }
              if (available.length === 0) setMessage("These products are sold out right now.");
              else if (available.length < items.length) setMessage("Some products are sold out right now.");
            } catch {
              setMessage("That did not work. Check your internet and try again.");
            }
          })
        }
        className="btn btn-outline"
      >
        <RotateCcw aria-hidden className={`size-4 ${pending ? "animate-spin" : ""}`} />
        Order again
      </button>
      <p role="status" className="basis-full text-sm font-medium empty:hidden">
        {message}
      </p>
    </>
  );
}

export function CancelOrder({ token, number }: { token: string; number: string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-outline text-danger">
        Cancel order
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Cancel your order?" side="center" className="max-w-md">
        <div className="p-5">
          <p>Order {number} will not be sent. You can order again at any time.</p>
          {message && (
            <p role="alert" className="mt-3 font-medium text-danger">
              {message}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setOpen(false)} className="btn btn-outline">
              Keep order
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await cancelMyOrder(token).catch(() => ({
                    message: "We could not reach the shop. Check your internet and try again.",
                  }));
                  setMessage(result.message ?? "");
                  if (!result.message) setOpen(false);
                })
              }
              className="btn bg-danger text-white"
            >
              {pending ? "Cancelling…" : "Yes, cancel it"}
            </button>
          </div>
        </div>
      </Drawer>
    </>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // The browser does not allow it. The text can still be selected.
        }
      }}
      className="btn btn-outline"
    >
      {copied ? (
        <Check aria-hidden className="size-4 text-success" />
      ) : (
        <Copy aria-hidden className="size-4" />
      )}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
