"use client";

import { LoaderCircle, Minus, Plus, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createOrder, searchVariants } from "@/actions/admin";
import { ADMIN_PATH } from "@/config/admin";
import { paymentLabels } from "@/config/payments";
import { provinces } from "@/config/site";
import { createUuid, formatOptions, formatPrice, shippingFor } from "@/lib/utils";
import type { FoundVariant, SettingsRow } from "@/types/admin";
import { Fields, type Field, type Values } from "./fields";
import { Nothing, Panel, Thumb } from "./ui";

type Line = FoundVariant & { quantity: number };

const empty: Values = {
  name: "",
  phone: "",
  address: "",
  city: "Lahore",
  province: "Punjab",
  notes: "",
  payment: "cod",
  channel: "phone",
  coupon: "",
};

export function NewOrderForm({ settings }: { settings: SettingsRow }) {
  const router = useRouter();
  const payments = [
    ...(settings.cod_enabled ? (["cod"] as const) : []),
    ...(settings.bank_details ? (["bank"] as const) : []),
    ...(settings.easypaisa_details ? (["easypaisa"] as const) : []),
    ...(settings.jazzcash_details ? (["jazzcash"] as const) : []),
  ];
  const [values, setValues] = useState<Values>({ ...empty, payment: payments[0] ?? "cod" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [pending, startTransition] = useTransition();
  // Pressing twice, or again after a lost connection, creates one order.
  const key = useRef("");

  // Next.js keeps this page alive after leaving it. The next order starts empty.
  useLayoutEffect(
    () => () => {
      setValues((current) => ({ ...empty, payment: current.payment }));
      setLines([]);
      setErrors({});
      key.current = "";
    },
    [],
  );

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const shipping = shippingFor(subtotal, {
    shippingFee: settings.shipping_fee,
    freeShippingThreshold: settings.free_shipping_threshold,
  });

  const fields: Field[] = [
    { name: "name", label: "Name", half: true },
    { name: "phone", label: "Mobile number", half: true },
    { name: "address", label: "Address" },
    { name: "city", label: "City", half: true },
    {
      name: "province",
      label: "Province",
      type: "select",
      half: true,
      options: provinces.map((value) => ({ value, label: value })),
    },
    { name: "notes", label: "Notes for the rider", type: "textarea", optional: true },
    {
      name: "payment",
      label: "Payment",
      type: "select",
      half: true,
      options: payments.map((value) => ({ value, label: paymentLabels[value] })),
    },
    {
      name: "channel",
      label: "Ordered by",
      type: "select",
      half: true,
      options: [
        { value: "phone", label: "Phone" },
        { value: "whatsapp", label: "WhatsApp" },
      ],
    },
    { name: "coupon", label: "Discount code", optional: true, half: true },
  ];

  const setQuantity = (id: string, quantity: number) =>
    setLines((current) =>
      current.map((line) =>
        line.id === id ? { ...line, quantity: Math.max(1, Math.min(quantity, line.stock, 100)) } : line,
      ),
    );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        key.current ||= createUuid();
        startTransition(async () => {
          try {
            const result = await createOrder({
              ...values,
              key: key.current,
              items: lines.map((line) => ({ variantId: line.id, quantity: line.quantity })),
            });
            if (result.ok) {
              toast.success("The order was added");
              window.dispatchEvent(new Event("admin-changed"));
              router.push(`${ADMIN_PATH}/orders/${result.data}`);
            } else {
              setErrors(result.fields ?? {});
              toast.error(result.message);
            }
          } catch {
            toast.error("No connection to the server. Check your internet and try again.");
          }
        });
      }}
      className="grid items-start gap-6 xl:grid-cols-2"
    >
      <Panel title="Products">
        <div className="p-5 pt-2">
          <VariantSearch
            chosen={lines.map((line) => line.id)}
            onPick={(variant) => setLines((current) => [...current, { ...variant, quantity: 1 }])}
          />
          {errors.items && lines.length === 0 && <p className="mt-2 text-sm text-danger">{errors.items}</p>}
        </div>
        {lines.length === 0 ? (
          <Nothing>Search for a product to add it.</Nothing>
        ) : (
          <ul className="divide-y divide-line border-t border-line px-5">
            {lines.map((line) => (
              <li key={line.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <Thumb src={line.image} />
                <span className="min-w-40 flex-1">
                  <span className="block font-semibold">{line.name}</span>
                  <span className="text-sm text-muted">
                    {[formatOptions(line.options), `${line.stock} in stock`].filter(Boolean).join(", ")}
                  </span>
                </span>
                <span className="flex items-center rounded-lg border border-line">
                  <button
                    type="button"
                    aria-label={`One less ${line.name}`}
                    disabled={line.quantity <= 1}
                    onClick={() => setQuantity(line.id, line.quantity - 1)}
                    className="icon-btn disabled:opacity-40"
                  >
                    <Minus aria-hidden className="size-4" />
                  </button>
                  <span className="w-8 text-center font-semibold tabular-nums">{line.quantity}</span>
                  <button
                    type="button"
                    aria-label={`One more ${line.name}`}
                    disabled={line.quantity >= line.stock}
                    onClick={() => setQuantity(line.id, line.quantity + 1)}
                    className="icon-btn disabled:opacity-40"
                  >
                    <Plus aria-hidden className="size-4" />
                  </button>
                </span>
                <span className="w-24 text-right font-semibold tabular-nums">
                  {formatPrice(line.price * line.quantity)}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${line.name}`}
                  onClick={() => setLines((current) => current.filter((other) => other.id !== line.id))}
                  className="icon-btn text-danger"
                >
                  <Trash2 aria-hidden className="size-4.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <dl className="space-y-2 border-t border-line p-5">
          <div className="flex justify-between text-muted">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatPrice(subtotal)}</dd>
          </div>
          <div className="flex justify-between text-muted">
            <dt>Delivery</dt>
            <dd className="tabular-nums">{shipping ? formatPrice(shipping) : "Free"}</dd>
          </div>
          <div className="flex justify-between pt-2 text-xl font-bold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatPrice(subtotal + shipping)}</dd>
          </div>
          {values.coupon && (
            <p className="text-sm text-muted">The discount code is taken off when you save the order.</p>
          )}
        </dl>
      </Panel>
      <Panel title="Customer">
        <div className="p-5 pt-2">
          <Fields
            fields={fields}
            values={values}
            errors={errors}
            onChange={(name, value) => {
              setErrors((current) => ({ ...current, [name]: "" }));
              setValues((current) => ({ ...current, [name]: value }));
            }}
          />
          <button type="submit" disabled={pending} className="btn btn-primary mt-6 min-h-12 w-full">
            {pending ? "Saving…" : "Save order"}
          </button>
        </div>
      </Panel>
    </form>
  );
}

function VariantSearch({ chosen, onPick }: { chosen: string[]; onPick: (variant: FoundVariant) => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ text: string; items: FoundVariant[] }>({ text: "", items: [] });
  const wanted = text.trim();

  useEffect(() => {
    if (!wanted) return;
    let current = true;
    const timer = setTimeout(() => {
      searchVariants(wanted)
        .then((items) => current && setFound({ text: wanted, items }))
        .catch(() => current && setFound({ text: wanted, items: [] }));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [wanted]);

  const searching = wanted !== "" && found.text !== wanted;
  const items = wanted ? found.items.filter((item) => !chosen.includes(item.id)) : [];
  return (
    <div>
      <div className="relative">
        {searching ? (
          <LoaderCircle aria-hidden className="absolute top-3 left-3 size-5 animate-spin text-navy-700" />
        ) : (
          <Search aria-hidden className="absolute top-3 left-3 size-5 text-muted" />
        )}
        <input
          type="search"
          aria-label="Search a product or SKU"
          placeholder="Search a product or SKU"
          value={text}
          maxLength={100}
          onChange={(event) => setText(event.target.value)}
          // Enter must not save the unfinished order.
          onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
          className="field pl-10"
        />
      </div>
      {items.length > 0 && (
        <ul className="mt-2 max-h-80 overflow-y-auto rounded-lg border border-line">
          {items.map((variant) => (
            <li key={variant.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(variant);
                  setText("");
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface"
              >
                <Thumb src={variant.image} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{variant.name}</span>
                  <span className="text-sm text-muted">
                    {[formatOptions(variant.options), `${variant.stock} in stock`].filter(Boolean).join(", ")}
                  </span>
                </span>
                <span className="font-semibold">{formatPrice(variant.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {wanted && !searching && items.length === 0 && (
        <p className="mt-2 text-sm text-muted">Nothing in stock matches.</p>
      )}
    </div>
  );
}
