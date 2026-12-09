"use client";

import { Minus, Plus, Printer, ScanBarcode, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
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

type CartLine = {
  productId: string;
  quantity: number;
  discountMode: "amount" | "percent";
  discountValue: string;
};

type Done = { saleId: string; receiptNumber: string; total: number; changeDue: number };

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "mobile", label: "Mobile" },
  { value: "other", label: "Other" },
];

export function Checkout({
  products,
  categories,
  customers,
  currency,
  maxDiscountPercent,
  allowNegativeStock,
  canSell,
}: {
  products: PosProduct[];
  categories: { id: string; name: string }[];
  customers: PosCustomer[];
  currency: string;
  maxDiscountPercent: number;
  allowNegativeStock: boolean;
  /** false = no open shift (cashier): the screen is shown read-only. */
  canSell: boolean;
}) {
  const money = useMemo(() => {
    const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency });
    return (n: number) => fmt.format(n);
  }, [currency]);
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

  // ---- product list (filtered by search and category) ------------------------------------------------------------
  const q = search.trim().toLowerCase();
  const visible = products.filter(
    (p) =>
      (!category || p.categoryId === category) &&
      (!q ||
        p.name.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.barcode?.includes(q)),
  );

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
    const target = exact ?? (visible.length === 1 ? visible[0] : undefined);
    if (target) {
      add(target);
      setSearch("");
    } else {
      setNotice(
        visible.length === 0
          ? `No product matches "${search}".`
          : "Several products match: tap one.",
      );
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

  // Quick cash amounts: exact, then round-ups.
  const quickCash = [
    ...new Set(
      [
        totals.total,
        ...[1, 5, 10, 20, 50, 100].map((step) => Math.ceil(totals.total / step) * step),
      ].filter((v) => v >= totals.total && v > 0),
    ),
  ].slice(0, 5);

  if (done) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-emerald-700">Sale complete · {done.receiptNumber}</p>
        <p className="mt-4 text-sm text-slate-500">Change due</p>
        <p className="text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">
          {money(done.changeDue)}
        </p>
        <p className="mt-2 text-sm text-slate-500">Total {money(done.total)}</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href={`/pos/receipts/${done.saleId}?print=1`}
            target="_blank"
            className="inline-flex h-11 items-center gap-2 rounded-md border border-slate-300 bg-white px-5 font-medium text-slate-900 hover:bg-slate-50"
          >
            <Printer className="size-4" aria-hidden /> Print receipt
          </Link>
          <Button size="lg" onClick={newSale} autoFocus>
            New sale
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_26rem]">
      {/* Products ------------------------------------------------------------ */}
      <section aria-label="Products" className="space-y-3">
        <div className="relative">
          <ScanBarcode
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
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
            className="h-12 pl-10 text-base"
          />
        </div>
        {notice ? <Alert tone="warning">{notice}</Alert> : null}

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categories">
          {[{ id: null, name: "All" }, ...categories].map((c) => (
            <button
              key={c.id ?? "all"}
              type="button"
              onClick={() => setCategory(c.id)}
              aria-pressed={category === c.id}
              className={cn(
                "rounded-full px-3 py-1 text-sm font-medium",
                category === c.id
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {visible.map((p) => {
            const left = p.stock - inCart(p.id);
            const soldOut = p.trackStock && !allowNegativeStock && left <= 0;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => add(p)}
                  disabled={!canSell || soldOut}
                  className="flex h-full w-full flex-col rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="line-clamp-2 text-sm font-medium text-slate-900">{p.name}</span>
                  <span className="mt-auto pt-2 text-base font-semibold text-slate-900 tabular-nums">
                    {money(p.price)}
                    <span className="text-xs font-normal text-slate-500"> /{p.unit}</span>
                  </span>
                  <span className={cn("text-xs", soldOut ? "text-red-600" : "text-slate-500")}>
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
            <li className="col-span-full py-10 text-center text-sm text-slate-500">No products.</li>
          ) : null}
        </ul>
      </section>

      {/* Cart & payment ------------------------------------------------------ */}
      <section aria-label="Cart" className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="font-semibold text-slate-900">Cart</h2>
            <span className="text-xs text-slate-500">
              {maxDiscountPercent < 100
                ? `Your discount limit: ${maxDiscountPercent}% per item`
                : "No discount limit"}
            </span>
          </div>

          {lines.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              Scan or tap a product to start a sale.
            </p>
          ) : (
            <ul className="max-h-[45vh] divide-y divide-slate-100 overflow-y-auto">
              {lines.map(({ line, product, priced, overLimit, overPrice, overStock }) => {
                const decimal = allowsDecimalQuantity(product.unit);
                const step = decimal ? 0.1 : 1;
                return (
                  <li key={product.id} className="space-y-2 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {product.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {money(product.price)} /{product.unit}
                          {product.taxRate ? ` · tax ${product.taxRate}%` : ""}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 tabular-nums">
                        {money(priced.lineTotal)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-md ring-1 ring-slate-300">
                        <button
                          type="button"
                          aria-label={`One less ${product.name}`}
                          className="p-1.5 text-slate-600 hover:bg-slate-100"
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
                          className="w-16 border-x border-slate-300 py-1 text-center text-sm tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={`One more ${product.name}`}
                          className="p-1.5 text-slate-600 hover:bg-slate-100"
                          onClick={() =>
                            update(product.id, { quantity: roundQuantity(line.quantity + step) })
                          }
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>
                      <label className="flex items-center gap-1 text-xs text-slate-600">
                        Discount
                        <input
                          aria-label={`Discount on ${product.name}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.discountValue}
                          onChange={(e) => update(product.id, { discountValue: e.target.value })}
                          placeholder="0"
                          className={cn(
                            "w-16 rounded-md px-2 py-1 text-right text-sm tabular-nums ring-1 focus:outline-none",
                            overLimit || overPrice ? "ring-red-400" : "ring-slate-300",
                          )}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          update(product.id, {
                            discountMode: line.discountMode === "amount" ? "percent" : "amount",
                          })
                        }
                        className="rounded-md px-1.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50"
                        aria-label="Switch between amount and percent"
                      >
                        {line.discountMode === "amount" ? currency : "%"}
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(product.id)}
                        className="ml-auto p-1.5 text-slate-400 hover:text-red-600"
                        aria-label={`Remove ${product.name}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {priced.discount > 0 && !overLimit && !overPrice ? (
                      <p className="text-xs text-emerald-700">−{money(priced.discount)} discount</p>
                    ) : null}
                    {overLimit ? (
                      <p className="text-xs text-red-600">
                        Over your {maxDiscountPercent}% discount limit.
                      </p>
                    ) : null}
                    {overPrice ? (
                      <p className="text-xs text-red-600">Discount is larger than the price.</p>
                    ) : null}
                    {overStock ? (
                      <p className="text-xs text-red-600">Only {product.stock} in stock.</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <dl className="space-y-1 border-t border-slate-100 px-4 py-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Subtotal</dt>
              <dd className="tabular-nums">{money(totals.subtotal)}</dd>
            </div>
            {totals.discountTotal > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <dt>Discounts</dt>
                <dd className="tabular-nums">−{money(totals.discountTotal)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-slate-600">Tax</dt>
              <dd className="tabular-nums">{money(totals.taxTotal)}</dd>
            </div>
            <div className="flex justify-between pt-1 text-lg font-semibold text-slate-900">
              <dt>Total</dt>
              <dd className="tabular-nums">{money(totals.total)}</dd>
            </div>
          </dl>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="block text-sm font-medium text-slate-700">
            Customer (optional)
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={cn(selectClass, "mt-1")}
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
            {METHODS.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={method === m.value}
                onClick={() => setMethod(m.value)}
                className={cn(
                  "rounded-md py-2 text-sm font-medium",
                  method === m.value
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          {method === "cash" ? (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                Cash received
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value)}
                  placeholder={totals.total.toFixed(2)}
                  className="mt-1 h-11 text-lg tabular-nums"
                />
              </label>
              {totals.total > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {quickCash.map((v, i) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTendered(v.toFixed(2))}
                      className="rounded-md px-2.5 py-1 text-sm text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                    >
                      {i === 0 ? "Exact" : money(v)}
                    </button>
                  ))}
                </div>
              ) : null}
              <p
                className={cn(
                  "text-sm",
                  amountPaid >= totals.total ? "text-slate-600" : "text-red-600",
                )}
              >
                {amountPaid >= totals.total && lines.length > 0 ? (
                  <>
                    Change: <span className="font-semibold text-slate-900">{money(change)}</span>
                  </>
                ) : lines.length > 0 ? (
                  `${money(roundMoney(totals.total - amountPaid))} still to pay`
                ) : null}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              Charge {money(totals.total)} by {method}.
            </p>
          )}

          {error ? <Alert tone="error">{error}</Alert> : null}

          <Button size="lg" className="w-full" onClick={complete} disabled={!canComplete}>
            {pending ? "Completing…" : `Complete sale · ${money(totals.total)}`}
          </Button>
          {lines.length > 0 ? (
            <button
              type="button"
              onClick={newSale}
              className="w-full text-center text-sm text-slate-500 hover:underline"
            >
              Clear cart
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
