"use client";

import { useState } from "react";
import { setCost } from "@/actions/admin";
import { toNumber } from "./fields";
import { useAction } from "./use-action";

/** Adds the cost price of a product without opening it. */
export function CostInput({ id, name }: { id: string; name: string }) {
  const [cost, setValue] = useState<number | null>(null);
  const { pending, run } = useAction();
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (cost !== null) run(() => setCost(id, cost), `Cost of ${name} saved`);
      }}
    >
      <input
        aria-label={`Cost price of ${name}`}
        inputMode="numeric"
        placeholder="Rs."
        value={cost ?? ""}
        onChange={(event) => setValue(toNumber(event.target.value))}
        className="field w-28"
      />
      <button type="submit" disabled={pending || cost === null} className="btn btn-dark px-3.5">
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
