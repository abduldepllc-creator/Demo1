"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/actions/admin";

/** Runs a save or delete and reports the result in a small message. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<ActionResult<unknown>>, done?: string, then?: () => void) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        if (done) toast.success(done);
        then?.();
      } catch {
        toast.error("No connection to the server. Check your internet and try again.");
      }
    });
  }
  return { pending, run };
}
