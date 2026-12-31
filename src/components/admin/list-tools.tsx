"use client";

import { LoaderCircle, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/** Changes the address, which is where lists read their search and filters. */
function useListParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const href = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    return next.size ? `${pathname}?${next}` : pathname;
  };
  return {
    params,
    pending,
    href,
    set: (name: string, value: string) =>
      startTransition(() => router.replace(href(name, value), { scroll: false })),
  };
}

export function ListSearch({ label }: { label: string }) {
  const { params, pending, set } = useListParams();
  const search = params.get("q") ?? "";
  const [text, setText] = useState(search);
  // The address can also change without typing, for example after saving a product.
  const [sent, setSent] = useState(search);
  const [seen, setSeen] = useState(search);
  if (search !== seen) {
    setSeen(search);
    if (search !== sent) {
      setSent(search);
      setText(search);
    }
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="relative min-w-0 flex-1 basis-60">
      {pending ? (
        <LoaderCircle aria-hidden className="absolute top-3 left-3 size-5 animate-spin text-navy-700" />
      ) : (
        <Search aria-hidden className="absolute top-3 left-3 size-5 text-muted" />
      )}
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        maxLength={100}
        onChange={(event) => {
          const { value } = event.target;
          setText(value);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            setSent(value.trim());
            set("q", value.trim());
          }, 300);
        }}
        className="field pl-10"
      />
    </div>
  );
}

export function ListSelect({
  name,
  label,
  options,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
}) {
  const { params, set } = useListParams();
  return (
    <select
      aria-label={label}
      value={params.get(name) ?? ""}
      onChange={(event) => set(name, event.target.value)}
      className="field w-auto max-w-full flex-1 basis-40 sm:flex-none"
    >
      <option value="">{label}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function ListTabs({
  name,
  tabs,
}: {
  name: string;
  tabs: { value: string; label: string; count?: number }[];
}) {
  const { params, href } = useListParams();
  const current = params.get(name) ?? "";
  return (
    <nav
      aria-label="Filter"
      className="flex gap-1 overflow-x-auto px-3 pt-3"
      style={{ scrollbarWidth: "none" }}
    >
      {tabs.map((tab) => {
        const active = tab.value === current;
        return (
          <Link
            key={tab.value}
            href={href(name, tab.value)}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 font-semibold transition-colors ${active ? "bg-navy-900 text-white" : "text-muted hover:bg-surface hover:text-ink"}`}
          >
            {tab.label}
            {tab.count !== undefined && <span className="text-sm tabular-nums opacity-75">{tab.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
