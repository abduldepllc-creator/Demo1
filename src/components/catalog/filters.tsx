"use client";

import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Drawer } from "@/components/ui/drawer";
import { catalogHref, sortOptions, type CatalogParams } from "@/lib/catalog-params";
import type { ProductSort } from "@/types";

type FilterProps = {
  basePath: string;
  params: CatalogParams;
  categories: { name: string; slug: string; productCount: number }[];
  total: number;
};

function FilterFields({ basePath, params, categories, onDone }: FilterProps & { onDone?: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (changes: Partial<CatalogParams>) =>
    startTransition(() => {
      router.push(catalogHref(basePath, params, changes), { scroll: false });
      onDone?.();
    });
  const toAmount = (value: FormDataEntryValue | null) => Number(value) || undefined;

  return (
    <div aria-busy={pending} className={`space-y-7 transition-opacity ${pending ? "opacity-60" : ""}`}>
      {categories.length > 0 && (
        <nav aria-label="Narrow by category">
          <h3 className="font-sans font-semibold">Category</h3>
          <ul className="mt-2 max-h-72 overflow-y-auto">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link
                  href={`/category/${category.slug}`}
                  onClick={onDone}
                  className="flex justify-between gap-3 py-1.5 hover:text-navy-700"
                >
                  {category.name}
                  <span className="text-muted tabular-nums">{category.productCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <form
        key={`${params.min}-${params.max}`}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          let min = toAmount(form.get("min"));
          let max = toAmount(form.get("max"));
          if (min && max && min > max) [min, max] = [max, min];
          go({ min, max });
        }}
      >
        <fieldset>
          <legend className="font-semibold">Price (Rs.)</legend>
          <div className="mt-2 flex items-center gap-2">
            <input
              name="min"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={params.min}
              placeholder="From"
              aria-label="Lowest price"
              className="field px-2.5"
            />
            <input
              name="max"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={params.max}
              placeholder="To"
              aria-label="Highest price"
              className="field px-2.5"
            />
          </div>
          <button type="submit" className="btn btn-outline mt-2 w-full">
            Apply price
          </button>
        </fieldset>
      </form>
      <div className="space-y-1">
        {(
          [
            ["stock", "In stock only"],
            ["sale", "On sale"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 py-1.5">
            <input
              type="checkbox"
              checked={params[key]}
              onChange={(event) => go({ [key]: event.target.checked })}
              className="size-5 accent-navy-900"
            />
            {label}
          </label>
        ))}
      </div>
    </div>
  );
}

export function FilterSidebar(props: FilterProps) {
  return <FilterFields {...props} />;
}

export function CatalogToolbar(props: FilterProps) {
  const { basePath, params, total } = props;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const active = [params.min || params.max, params.stock, params.sale].filter(Boolean).length;

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="w-full text-muted sm:w-auto">
        {total} {total === 1 ? "product" : "products"}
        {active > 0 && (
          <Link
            href={catalogHref(basePath, {
              ...params,
              min: undefined,
              max: undefined,
              stock: false,
              sale: false,
            })}
            className="link ml-4"
          >
            Clear filters
          </Link>
        )}
      </p>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-outline lg:hidden">
        <SlidersHorizontal aria-hidden className="size-4" />
        Filters{active > 0 && ` (${active})`}
      </button>
      <label className="flex items-center gap-2">
        <span className="hidden text-muted sm:inline">Sort by</span>
        <select
          aria-label="Sort by"
          value={params.sort}
          disabled={pending}
          onChange={(event) =>
            startTransition(() =>
              router.push(catalogHref(basePath, params, { sort: event.target.value as ProductSort | "" }), {
                scroll: false,
              }),
            )
          }
          className="field w-auto pr-8"
        >
          {params.q ? (
            <option value="">Best match</option>
          ) : (
            params.sort === "" && <option value="">Newest first</option>
          )}
          {sortOptions
            .filter((option) => params.q || params.sort !== "" || option.value !== "newest")
            .map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
        </select>
      </label>
      <Drawer open={open} onClose={() => setOpen(false)} title="Filters" side="left">
        <div className="flex-1 overflow-y-auto p-5">
          <FilterFields {...props} onDone={() => setOpen(false)} />
        </div>
      </Drawer>
    </div>
  );
}
