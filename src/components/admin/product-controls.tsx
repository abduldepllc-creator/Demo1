"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { adjustStock, flagProduct } from "@/actions/admin";
import { Toggle, toNumber } from "./fields";
import { useAction } from "./use-action";

export function ProductFlags({
  id,
  name,
  active,
  featured,
}: {
  id: string;
  name: string;
  active: boolean;
  featured: boolean;
}) {
  const { pending, run } = useAction();
  return (
    <div className="flex items-center gap-2">
      <Toggle
        hideLabel
        label={`${name} is visible`}
        checked={active}
        disabled={pending}
        onChange={(value) =>
          run(() => flagProduct(id, { active: value }), value ? `${name} is visible` : `${name} is hidden`)
        }
      />
      <button
        type="button"
        aria-pressed={featured}
        aria-label={`Show ${name} on the home page`}
        title="Show on the home page"
        disabled={pending}
        onClick={() =>
          run(
            () => flagProduct(id, { featured: !featured }),
            featured ? `${name} left the home page` : `${name} is on the home page`,
          )
        }
        className="icon-btn"
      >
        <Star
          aria-hidden
          className={`size-5 ${featured ? "fill-gold-400 text-gold-400" : "text-muted/60"}`}
        />
      </button>
    </div>
  );
}

/** Adds or takes pieces, so orders arriving at the same moment are not lost. */
export function StockAdjuster({ id, name }: { id: string; name: string }) {
  const [amount, setAmount] = useState<number | null>(null);
  const { pending, run } = useAction();
  const change = (sign: 1 | -1) =>
    amount &&
    run(
      () => adjustStock(id, sign * amount),
      `Stock of ${name} changed`,
      () => setAmount(null),
    );
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        change(1);
      }}
    >
      <input
        aria-label={`Pieces of ${name}`}
        inputMode="numeric"
        placeholder="Pieces"
        value={amount ?? ""}
        onChange={(event) => setAmount(toNumber(event.target.value))}
        className="field w-22"
      />
      <button type="submit" disabled={pending || !amount} className="btn btn-dark px-3.5">
        Add
      </button>
      <button
        type="button"
        disabled={pending || !amount}
        onClick={() => change(-1)}
        className="btn btn-outline px-3.5"
      >
        Take
      </button>
    </form>
  );
}
