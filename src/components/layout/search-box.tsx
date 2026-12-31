"use client";

import { Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/utils";
import type { ProductCardData } from "@/types";

type Results = { query: string; items: ProductCardData[]; total: number };

/** Product search with suggestions while typing. */
export function SearchBox({ id }: { id: string }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (response.ok) setResults({ query: term, ...(await response.json()) });
      } catch {
        // Cancelled or offline: the form still works without suggestions.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const show = open && term.length >= 2 && results !== null;
  const allResults = `/products?q=${encodeURIComponent(term)}`;

  return (
    <form
      ref={form}
      role="search"
      action="/products"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        if (!term) return;
        setOpen(false);
        router.push(allResults);
      }}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!form.current?.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <input
        id={id}
        name="q"
        type="search"
        value={query}
        maxLength={100}
        autoComplete="off"
        placeholder="Search products"
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        className="field bg-surface pr-12"
      />
      <button
        type="submit"
        aria-label="Search"
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-navy-700 hover:bg-line"
      >
        <Search aria-hidden className="size-5" />
      </button>
      {show && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-line bg-white shadow-xl">
          {results.items.length === 0 ? (
            <p className="p-4 text-muted">Nothing found for “{results.query}”.</p>
          ) : (
            <ul>
              {results.items.map((product) => (
                <li key={product.id}>
                  <Link
                    href={`/product/${product.slug}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 hover:bg-surface focus-visible:bg-surface"
                  >
                    <span className="relative size-12 shrink-0 rounded-md bg-surface">
                      {product.images[0] && (
                        <Image
                          src={product.images[0].url}
                          alt=""
                          fill
                          sizes="48px"
                          className="object-contain p-1"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{product.name}</span>
                    <span className="font-semibold whitespace-nowrap">{formatPrice(product.price)}</span>
                  </Link>
                </li>
              ))}
              {results.total > results.items.length && (
                <li className="border-t border-line">
                  <Link
                    href={allResults}
                    onClick={() => setOpen(false)}
                    className="link block p-3 text-center"
                  >
                    See all {results.total} results
                  </Link>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
