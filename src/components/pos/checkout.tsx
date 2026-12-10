"use client";

import {
  BadgePercent,
  Banknote,
  CheckCircle2,
  CircleEllipsis,
  CreditCard,
  Minus,
  Plus,
  Printer,
  ScanBarcode,
  ShoppingCart,
  Smartphone,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import {
  type ReactNode,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { completeSaleAction } from "@/actions/cashier/pos";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import {
  allowsDecimalQuantity,
  exceedsDiscountLimit,
  priceLine,
  roundMoney,
  roundQuantity,
  sumLines,
} from "@/lib/pos/pricing";
import type { PosCustomer, PosProduct } from "@/services/pos/types";
import type { PaymentMethod } from "@/types/models";
import { CURRENCY_SYMBOL, formatMoney } from "@/lib/utils/format";

type CartLine = {
  productId: string;
  quantity: number;
  discountMode: "amount" | "percent";
  discountValue: string;
};

/** Tiles drawn at once; more stay one search away, so huge catalogues stay fast. */
const MAX_TILES = 120;

function filterProducts(products: PosProduct[], search: string, category: string | null) {
  const q = search.trim().toLowerCase();
  return products.filter(
    (p) =>
      (!category || p.categoryId === category) &&
      (!q ||
        p.name.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.barcode?.includes(q)),
  );
}

type Done = { saleId: string; receiptNumber: string; total: number; changeDue: number };

const METHODS: { value: PaymentMethod; label: string; icon: LucideIcon }[] = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "card", label: "Card", icon: CreditCard },
  { value: "mobile", label: "Mobile", icon: Smartphone },
  { value: "other", label: "Other", icon: CircleEllipsis },
];

export function Checkout({
  products,
  categories,
  customers,
  maxDiscountPercent,
  allowNegativeStock,
  canSell,
  header,
}: {
  products: PosProduct[];
  categories: { id: string; name: string }[];
  customers: PosCustomer[];
  maxDiscountPercent: number;
  allowNegativeStock: boolean;
  /** false = no open shift (cashier): the screen is shown read-only. */
  canSell: boolean;
  /** Shop name and shift status, shown above the search box. */
  header?: ReactNode;
}) {
  const money = formatMoney;
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [tendered, setTendered] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [pending, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);
  const cartRef = useRef<HTMLElement>(null);
  // Phones: the cart is below the products. Show a "View cart" bar until the
  // cart itself is on screen (one cheap IntersectionObserver, no scroll events).
  const [cartInView, setCartInView] = useState(false);
  useEffect(() => {
    const el = cartRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setCartInView(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [done]);

  // Barcode scanners type like a keyboard. If the cashier last clicked a button
  // (e.g. "+" or a product tile), send the typing to the search box so the scan
  // isn't lost. Typing in other fields (quantity, cash, discount) is left alone.
  useEffect(() => {
    if (!canSell || done) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
      const el = document.activeElement;
      const typing =
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        (el instanceof HTMLElement && el.isContentEditable);
      if (typing || document.querySelector("dialog[open]")) return;
      searchRef.current?.focus(); // the key itself then lands in the search box
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canSell, done]);

  // ---- cart maths (identical to the database) ------------------------------
  const lines = cart.flatMap((line) => {
    const product = byId.get(line.productId);
    if (!product) return [];
    const gross = roundMoney(product.price * line.quantity);
    const value = Number(line.discountValue) || 0;
    const discount =
      line.discountMode === "percent"
        ? Math.floor(((gross * Math.min(value, 100)) / 100) * 100 + 1e-6) / 100 // round DOWN so % never exceeds the limit
        : roundMoney(value);
    const priced = priceLine(product.price, line.quantity, discount, product.taxRate);
    const overLimit = exceedsDiscountLimit(priced.gross, priced.discount, maxDiscountPercent);
    const overPrice = priced.discount > priced.gross;
    const cartQty = cart
      .filter((l) => l.productId === product.id)
      .reduce((s, l) => s + l.quantity, 0);
    const overStock = product.trackStock && !allowNegativeStock && cartQty > product.stock;
    return [{ line, product, priced, overLimit, overPrice, overStock }];
  });
  const totals = sumLines(lines.map((l) => l.priced));
  const amountPaid = method === "cash" ? Number(tendered) || 0 : totals.total;
  const change = roundMoney(amountPaid - totals.total);
  const problems = lines.some((l) => l.overLimit || l.overPrice || l.overStock);
  const canComplete =
    canSell && lines.length > 0 && !problems && amountPaid >= totals.total && !pending;

  const inCart = (id: string) =>
    cart.filter((l) => l.productId === id).reduce((s, l) => s + l.quantity, 0);

  // ---- product list (filtered by search and category) ------------------------
  // The grid filters on a DEFERRED copy of the search: typing and scanning stay
  // instant, and React redraws the tiles when it has time. Enter always uses
  // the live text (see onSearchEnter), so a fast scan is never missed.
  const deferredSearch = useDeferredValue(search);
  const visible = useMemo(
    () => filterProducts(products, deferredSearch, category),
    [products, deferredSearch, category],
  );
  const shown = visible.length > MAX_TILES ? visible.slice(0, MAX_TILES) : visible;

  // ---- actions ---------------------------------------------------------------
  function add(product: PosProduct) {
    setError(null);
    if (product.trackStock && !allowNegativeStock && inCart(product.id) + 1 > product.stock) {
      setNotice(`Not enough stock for ${product.name} (available: ${product.stock}).`);
      return;
    }
    setNotice(null);
    setCart((current) => {
      const existing = current.find((l) => l.productId === product.id);
      if (existing) {
        return current.map((l) =>
          l === existing ? { ...l, quantity: roundQuantity(l.quantity + 1) } : l,
        );
      }
      return [
        ...current,
        { productId: product.id, quantity: 1, discountMode: "amount", discountValue: "" },
      ];
    });
  }

  function update(productId: string, patch: Partial<CartLine>) {
    setError(null);
    setCart((current) => current.map((l) => (l.productId === productId ? { ...l, ...patch } : l)));
  }

  function remove(productId: string) {
    setCart((current) => current.filter((l) => l.productId !== productId));
  }

  /** Enter in the search box: exact barcode/SKU → add; or the only match → add. */
  function onSearchEnter() {
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.barcode?.toLowerCase() === q || p.sku?.toLowerCase() === q,
    );
    const matches = exact ? [] : filterProducts(products, search, category);
    const target = exact ?? (matches.length === 1 ? matches[0] : undefined);
    if (target) {
      add(target);
      setSearch("");
    } else if (matches.length === 0) {
      setNotice(`No product matches "${search}".`);
      // Select the unknown code so the next scan replaces it instead of being
      // added to the end of it.
      searchRef.current?.select();
    } else {
      setNotice("Several products match: tap one.");
    }
  }

  function newSale() {
    setCart([]);
    setDone(null);
    setError(null);
    setNotice(null);
    setTendered("");
    setCustomerId("");
    setMethod("cash");
    searchRef.current?.focus();
  }

  function complete() {
    if (!canComplete) return;
    setError(null);
    startTransition(async () => {
      const result = await completeSaleAction({
        items: lines.map((l) => ({
          productId: l.product.id,
          quantity: roundQuantity(l.line.quantity),
          discountAmount: l.priced.discount,
        })),
        paymentMethod: method,
        amountPaid: roundMoney(amountPaid),
        customerId: customerId || null,
        notes: null,
      });
      if (result.ok) {
        setDone(result);
        setCart([]);
      } else {
        setError(result.error);
      }
    });
  }

  // Quick cash amounts: exact, then round-ups to Pakistani notes.
  const quickCash = [
    ...new Set(
      [
        totals.total,
        ...[10, 50, 100, 500, 1000, 5000].map((step) => Math.ceil(totals.total / step) * step),
      ].filter((v) => v >= totals.total && v > 0),
    ),
  ].slice(0, 5);

  const itemCount = roundQuantity(lines.reduce((s, l) => s + l.line.quantity, 0));

  if (done) {
    return (
      <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-center shadow-sm">
        <div className="bg-emerald-600 px-8 py-6 text-white">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-white/15">
            <CheckCircle2 className="size-7" aria-hidden />
          </span>
          <p className="mt-3 text-sm font-medium text-emerald-50">
            Sale complete · {done.receiptNumber}
          </p>
        </div>
        <div className="px-8 py-6">
          <p className="text-sm font-medium text-slate-500">Change due</p>
          <p className="mt-1 text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {money(done.changeDue)}
          </p>
          <p className="mt-2 text-sm text-slate-500">Total {money(done.total)}</p>
          <div className="mt-7 grid grid-cols-2 gap-3">
            <Link
              href={`/pos/receipts/${done.saleId}?print=1`}
              target="_blank"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50"
            >
              <Printer className="size-4" aria-hidden /> Print receipt
            </Link>
            <Button size="lg" className="h-12" onClick={newSale} autoFocus>
              <Plus className="size-4" aria-hidden />
              New sale
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_24rem] xl:grid-cols-[1fr_27rem]">
      {/* Products ------------------------------------------------------------ */}
      <section aria-label="Products" className="space-y-3">
        {header}
        <div className="relative">
          <span className="bg-brand-600 pointer-events-none absolute top-1/2 left-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-white">
            <ScanBarcode className="size-5" aria-hidden />
          </span>
          <Input
            ref={searchRef}
            autoFocus
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setNotice(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onSearchEnter();
              }
            }}
            placeholder="Scan a barcode or search by name / SKU, then press Enter"
            aria-label="Scan or search products"
            className="h-13 rounded-xl border-slate-200 pr-20 pl-14 text-base shadow-sm"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-sans text-xs font-medium text-slate-500 sm:block">
            Enter ↵
          </kbd>
        </div>
        {notice ? <Alert tone="warning">{notice}</Alert> : null}

        <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Categories">
          {[{ id: null, name: "All" }, ...categories].map((c) => (
            <button
              key={c.id ?? "all"}
              type="button"
              onClick={() => setCategory(c.id)}
              aria-pressed={category === c.id}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                category === c.id
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-slate-300",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>

        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {shown.map((p) => {
            const qtyInCart = inCart(p.id);
            const left = p.stock - qtyInCart;
            const soldOut = p.trackStock && !allowNegativeStock && left <= 0;
            const low = p.trackStock && !soldOut && left <= 5;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => add(p)}
                  disabled={!canSell || soldOut}
                  className={cn(
                    "group relative flex h-full w-full flex-col rounded-xl border bg-white p-3 text-left shadow-sm transition-colors",
                    "hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2",
                    "disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-slate-200 disabled:hover:bg-white",
                    qtyInCart > 0 ? "border-brand-300 ring-brand-200 ring-1" : "border-slate-200",
                  )}
                >
                  {qtyInCart > 0 ? (
                    <span className="bg-brand-600 absolute -top-2 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold text-white tabular-nums shadow-sm">
                      {roundQuantity(qtyInCart)}
                    </span>
                  ) : null}
                  <span className="line-clamp-2 text-sm leading-snug font-medium text-slate-900">
                    {p.name}
                  </span>
                  <span className="mt-auto pt-2.5 text-base font-semibold text-slate-900 tabular-nums">
                    {money(p.price)}
                    <span className="text-xs font-normal text-slate-500"> /{p.unit}</span>
                  </span>
                  <span
                    className={cn(
                      "mt-1 inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                      soldOut
                        ? "bg-rose-50 text-rose-700"
                        : low
                          ? "bg-amber-50 text-amber-800"
                          : p.trackStock
                            ? "bg-slate-100 text-slate-600"
                            : "bg-sky-50 text-sky-700",
                    )}
                  >
                    {p.trackStock
                      ? soldOut
                        ? "Out of stock"
                        : `${roundQuantity(left)} in stock`
                      : "Service"}
                  </span>
                </button>
              </li>
            );
          })}
          {visible.length === 0 ? (
            <li className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-slate-500">
              No products.
            </li>
          ) : null}
        </ul>
        {visible.length > shown.length ? (
          <p className="text-center text-sm text-slate-500">
            Showing {shown.length} of {visible.length} products. Search or pick a category to find
            the rest.
          </p>
        ) : null}
      </section>

      {/* Cart & payment ------------------------------------------------------ */}
      <section
        ref={cartRef}
        id="cart"
        aria-label="Cart"
        className="flex scroll-mt-28 flex-col gap-3 lg:sticky lg:top-[4.5rem] lg:h-[calc(100vh-5.75rem)] lg:self-start lg:overflow-y-auto"
      >
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:min-h-[13rem] lg:flex-1">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <ShoppingCart className="text-brand-600 size-4.5" aria-hidden />
              Cart
              {lines.length > 0 ? (
                <span className="bg-brand-50 text-brand-700 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              ) : null}
            </h2>
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <BadgePercent className="size-3.5" aria-hidden />
              {maxDiscountPercent < 100
                ? `Your discount limit: ${maxDiscountPercent}% per item`
                : "No discount limit"}
            </span>
          </div>

          {lines.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center lg:flex-1 lg:py-4">
              <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <ScanBarcode className="size-5" aria-hidden />
              </span>
              <p className="mt-3 text-sm text-slate-500">Scan or tap a product to start a sale.</p>
            </div>
          ) : (
            <ul className="max-h-[42vh] divide-y divide-slate-100 overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1">
              {lines.map(({ line, product, priced, overLimit, overPrice, overStock }) => {
                const decimal = allowsDecimalQuantity(product.unit);
                const step = decimal ? 0.1 : 1;
                const problem = overLimit || overPrice || overStock;
                return (
                  <li
                    key={product.id}
                    className={cn("space-y-2 px-4 py-3", problem ? "bg-rose-50/60" : "")}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {product.name}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {money(product.price)} /{product.unit}
                          {product.taxRate ? ` · tax ${product.taxRate}%` : ""}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 tabular-nums">
                        {money(priced.lineTotal)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center overflow-hidden rounded-lg bg-white ring-1 ring-slate-300">
                        <button
                          type="button"
                          aria-label={`One less ${product.name}`}
                          className="p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          onClick={() =>
                            line.quantity - step <= 0
                              ? remove(product.id)
                              : update(product.id, {
                                  quantity: roundQuantity(line.quantity - step),
                                })
                          }
                        >
                          <Minus className="size-4" />
                        </button>
                        <input
                          aria-label={`Quantity of ${product.name}`}
                          type="number"
                          min={0}
                          step={decimal ? "0.001" : "1"}
                          value={line.quantity}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (v > 0)
                              update(product.id, {
                                quantity: decimal ? roundQuantity(v) : Math.round(v),
                              });
                          }}
                          className="focus:bg-brand-50/50 w-14 border-x border-slate-200 py-1.5 text-center text-sm font-medium tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={`One more ${product.name}`}
                          className="p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          onClick={() =>
                            update(product.id, { quantity: roundQuantity(line.quantity + step) })
                          }
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>
                      <div className="focus-within:ring-brand-500 flex items-center overflow-hidden rounded-lg ring-1 ring-slate-300">
                        <input
                          aria-label={`Discount on ${product.name}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.discountValue}
                          onChange={(e) => update(product.id, { discountValue: e.target.value })}
                          placeholder="Disc."
                          className={cn(
                            "w-16 px-2 py-1.5 text-right text-sm tabular-nums focus:outline-none",
                            overLimit || overPrice ? "bg-rose-50 text-rose-700" : "",
                          )}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            update(product.id, {
                              discountMode: line.discountMode === "amount" ? "percent" : "amount",
                            })
                          }
                          className="border-l border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100"
                          aria-label="Switch between amount and percent"
                        >
                          {line.discountMode === "amount" ? CURRENCY_SYMBOL : "%"}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(product.id)}
                        className="ml-auto rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove ${product.name}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {priced.discount > 0 && !overLimit && !overPrice ? (
                      <p className="text-xs font-medium text-emerald-700">
                        −{money(priced.discount)} discount
                      </p>
                    ) : null}
                    {overLimit ? (
                      <p className="text-xs font-medium text-rose-700">
                        Over your {maxDiscountPercent}% discount limit.
                      </p>
                    ) : null}
                    {overPrice ? (
                      <p className="text-xs font-medium text-rose-700">
                        Discount is larger than the price.
                      </p>
                    ) : null}
                    {overStock ? (
                      <p className="text-xs font-medium text-rose-700">
                        Only {product.stock} in stock.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <dl className="grid grid-cols-3 gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-xs">
            <div>
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="text-sm font-medium text-slate-900 tabular-nums">
                {money(totals.subtotal)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Discounts</dt>
              <dd
                className={cn(
                  "text-sm font-medium tabular-nums",
                  totals.discountTotal > 0 ? "text-emerald-700" : "text-slate-900",
                )}
              >
                {totals.discountTotal > 0 ? `−${money(totals.discountTotal)}` : money(0)}
              </dd>
            </div>
            <div className="text-right">
              <dt className="text-slate-500">Tax</dt>
              <dd className="text-sm font-medium text-slate-900 tabular-nums">
                {money(totals.taxTotal)}
              </dd>
            </div>
          </dl>
          <div className="flex items-baseline justify-between bg-slate-900 px-4 py-2.5 text-white">
            <span className="text-sm font-medium text-slate-300">Total</span>
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {money(totals.total)}
            </span>
          </div>
        </div>

        <div className="shrink-0 space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <label className="relative block">
            <span className="sr-only">Customer (optional)</span>
            <UserRound
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={cn(selectClass, "h-9 pl-9")}
            >
              <option value="">Walk-in customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.phone ? ` · ${c.phone}` : ""}
                </option>
              ))}
            </select>
          </label>

          <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-4 gap-1.5">
            {METHODS.map((m) => {
              const Icon = m.icon;
              const selected = method === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMethod(m.value)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors",
                    selected
                      ? "bg-brand-600 text-white shadow-sm"
                      : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-slate-300",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {m.label}
                </button>
              );
            })}
          </div>

          {method === "cash" ? (
            <>
              <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <span className="shrink-0">Cash received</span>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value)}
                  placeholder={totals.total.toFixed(2)}
                  className="h-11 text-right text-lg font-medium tabular-nums"
                />
              </label>
              {totals.total > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {quickCash.map((v, i) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTendered(v.toFixed(2))}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-sm font-medium tabular-nums ring-1 transition-colors",
                        i === 0
                          ? "bg-brand-50 text-brand-700 ring-brand-200 hover:bg-brand-100"
                          : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50",
                      )}
                    >
                      {i === 0 ? "Exact" : money(v)}
                    </button>
                  ))}
                </div>
              ) : null}
              {lines.length > 0 ? (
                amountPaid >= totals.total ? (
                  <p className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-sm text-emerald-800 ring-1 ring-emerald-200 ring-inset">
                    <span>Change:</span>
                    <span className="text-lg font-semibold tabular-nums">{money(change)}</span>
                  </p>
                ) : (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 ring-1 ring-rose-200 ring-inset">
                    {money(roundMoney(totals.total - amountPaid))} still to pay
                  </p>
                )
              ) : null}
            </>
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
              Charge {money(totals.total)} by {method}.
            </p>
          )}

          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="flex gap-2">
            <Button
              size="lg"
              variant="success"
              className="h-12 flex-1 text-base"
              onClick={complete}
              disabled={!canComplete}
            >
              {pending ? "Completing…" : `Complete sale · ${money(totals.total)}`}
            </Button>
            {lines.length > 0 ? (
              <button
                type="button"
                onClick={newSale}
                title="Clear cart"
                className="flex size-12 shrink-0 items-center justify-center rounded-lg text-slate-500 ring-1 ring-slate-200 transition-colors hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200"
              >
                <Trash2 className="size-4.5" aria-hidden />
                <span className="sr-only">Clear cart</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {lines.length > 0 && !cartInView ? (
        <a
          href="#cart"
          className="fixed inset-x-3 bottom-3 z-20 flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg lg:hidden"
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <ShoppingCart className="size-4.5" aria-hidden />
            View cart · {itemCount} {itemCount === 1 ? "item" : "items"}
          </span>
          <span className="text-base font-semibold tabular-nums">{money(totals.total)}</span>
        </a>
      ) : null}
    </div>
  );
}
