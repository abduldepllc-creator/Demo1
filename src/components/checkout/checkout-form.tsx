"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { submitOrder } from "@/actions/orders";
import { CartTotals } from "@/components/cart/cart-totals";
import { syncCart, useCartSync } from "@/components/cart/use-cart-sync";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/form-field";
import { PaymentChoice } from "./payment-choice";
import { WhatsAppIcon } from "@/components/ui/whatsapp";
import { cities, provinces } from "@/config/site";
import { CouponField, useCoupon } from "./coupon-field";
import { createUuid, formatOptions, formatPrice, shippingFor } from "@/lib/utils";
import { cartHasProblem, cartSubtotal, useCart } from "@/stores/cart";
import { useOrders } from "@/stores/orders";
import type { Order, StoreSettings } from "@/types";

export function CheckoutForm({ settings }: { settings: StoreSettings }) {
  useCartSync();
  const router = useRouter();
  const { lines, ready, clear, setCoupon } = useCart();
  const saved = useOrders();
  const coupon = useCoupon(cartSubtotal(lines));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [placed, setPlaced] = useState(false);
  const [pending, startTransition] = useTransition();
  const [sending, setSending] = useState<Order["channel"]>("website");
  // The same cart keeps the same key, so trying again after a lost
  // connection cannot create a second order.
  const attempt = useRef({ cart: "", key: "" });
  const summary = useRef<HTMLParagraphElement>(null);

  // Next.js keeps this page's state after leaving it. Start fresh next time.
  useLayoutEffect(() => () => setPlaced(false), []);

  if (!ready || !saved.ready || placed) return <div className="skeleton h-96" role="status" aria-label="Loading" />;
  if (lines.length === 0) {
    return <EmptyState title="Your cart is empty" text="Add a product before you check out." />;
  }

  const subtotal = cartSubtotal(lines);
  const { discount } = coupon;
  const total = subtotal - discount + shippingFor(subtotal, settings);
  const problem = cartHasProblem(lines);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const channel = button?.value === "whatsapp" ? "whatsapp" : "website";
    setSending(channel);
    const { remember, ...customer } = Object.fromEntries(
      [...new FormData(form)].map(([key, value]) => [key, String(value)]),
    );
    const items = lines.map(({ variantId, quantity }) => ({ variantId, quantity }));
    const cart = JSON.stringify([items, coupon.code]);
    if (attempt.current.cart !== cart) attempt.current = { cart, key: createUuid() };

    startTransition(async () => {
      setMessage("");
      setErrors({});
      let result;
      try {
        result = await submitOrder({
          idempotencyKey: attempt.current.key,
          customer,
          items,
          expectedTotal: total,
          channel,
          coupon: discount > 0 ? coupon.code : undefined,
        });
      } catch {
        setMessage("We could not reach the shop. Check your internet connection and try again.");
        return;
      }
      if (result.ok) {
        sessionStorage.setItem("kk-new-order", "1");
        saved.add({
          token: result.token,
          number: result.orderNumber,
          total,
          at: new Date().toISOString(),
        });
        const { name = "", phone = "", email = "", address = "", city = "", province = "" } = customer;
        saved.setCustomer(remember ? { name, phone, email, address, city, province } : {});
        setPlaced(true);
        clear();
        router.replace(`/order/${result.token}`);
        return;
      }
      setMessage(result.message);
      if (result.couponFailed) setCoupon("");
      if (result.cartChanged) {
        await syncCart().catch(() => {});
        router.refresh();
      }
      if (result.fields) {
        setErrors(result.fields);
        const first = Object.keys(result.fields)[0];
        const field = form.elements.namedItem(first);
        (field instanceof RadioNodeList ? (field[0] as HTMLElement) : (field as HTMLElement | null))?.focus();
      } else {
        summary.current?.focus();
      }
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      // A corrected field stops being red at once.
      onChange={({ target }) => {
        const { name } = target as unknown as HTMLInputElement;
        if (errors[name]) setErrors({ ...errors, [name]: "" });
      }}
      noValidate
      className="grid items-start gap-10 lg:grid-cols-[1fr_24rem]"
    >
      <div className="space-y-10">
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-2xl font-semibold">Contact</legend>
          <FormField label="Full name" name="name" error={errors.name}>
            {(field) => <input {...field} required autoComplete="name" defaultValue={saved.customer.name} />}
          </FormField>
          <FormField
            label="Mobile number"
            name="phone"
            error={errors.phone}
            hint="We call this number to confirm your order."
          >
            {(field) => (
              <input
                {...field}
                required
                type="tel"
                autoComplete="tel"
                placeholder="0300 1234567"
                defaultValue={saved.customer.phone}
              />
            )}
          </FormField>
          <FormField label="Email" name="email" optional error={errors.email} className="sm:col-span-2">
            {(field) => <input {...field} type="email" autoComplete="email" defaultValue={saved.customer.email} />}
          </FormField>
        </fieldset>

        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-2xl font-semibold">Delivery address</legend>
          <FormField label="Address" name="address" error={errors.address} className="sm:col-span-2">
            {(field) => (
              <textarea
                {...field}
                required
                rows={2}
                autoComplete="street-address"
                defaultValue={saved.customer.address}
                placeholder="House, street, area and a nearby landmark"
              />
            )}
          </FormField>
          <FormField label="City" name="city" error={errors.city}>
            {(field) => (
              <>
                <input
                  {...field}
                  required
                  autoComplete="address-level2"
                  list="cities"
                  defaultValue={saved.customer.city}
                />
                <datalist id="cities">
                  {cities.map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>
              </>
            )}
          </FormField>
          <FormField label="Province" name="province" error={errors.province}>
            {(field) => (
              <select {...field} required defaultValue={saved.customer.province || "Punjab"} autoComplete="address-level1">
                {provinces.map((province) => (
                  <option key={province}>{province}</option>
                ))}
              </select>
            )}
          </FormField>
          <FormField
            label="Notes for the rider"
            name="notes"
            optional
            error={errors.notes}
            className="sm:col-span-2"
          >
            {(field) => <textarea {...field} rows={2} />}
          </FormField>
          <label className="flex cursor-pointer items-center gap-3 sm:col-span-2">
            <input
              type="checkbox"
              name="remember"
              defaultChecked={saved.orders.length === 0 || Boolean(saved.customer.name)}
              className="size-5 shrink-0 accent-navy-900"
            />
            Remember my details on this device for next time
          </label>
        </fieldset>

        <section>
          <h2 className="mb-3 text-2xl font-semibold">Payment</h2>
          <PaymentChoice payments={settings.payments} total={total} error={errors.payment} />
        </section>
      </div>

      <section aria-label="Order summary" className="rounded-2xl bg-surface p-6 lg:sticky lg:top-44">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold">Your order</h2>
          <Link href="/cart" className="link">
            Edit cart
          </Link>
        </div>
        <ul className="my-5 max-h-80 space-y-4 overflow-y-auto">
          {lines.map((line) => (
            <li key={line.variantId} className="flex items-center gap-3">
              <span className="relative size-14 shrink-0 rounded-lg bg-white">
                {line.image && (
                  <Image src={line.image} alt="" fill sizes="56px" className="object-contain p-1" />
                )}
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                {line.name}
                <span className="block text-sm text-muted">
                  {[formatOptions(line.options), `Quantity: ${line.quantity}`].filter(Boolean).join(", ")}
                </span>
                {line.quantity > line.stock && (
                  <span className="block text-sm font-medium text-danger">
                    {line.stock === 0 ? "Sold out" : `Only ${line.stock} left`}
                  </span>
                )}
              </span>
              <span className="font-semibold whitespace-nowrap">
                {formatPrice(line.price * line.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mb-5">
          <CouponField coupon={coupon} />
        </div>
        <CartTotals subtotal={subtotal} settings={settings} discount={discount} />
        <p ref={summary} tabIndex={-1} role="alert" className="mt-4 font-medium text-danger empty:hidden">
          {message}
        </p>
        <button
          type="submit"
          disabled={pending || problem || coupon.checking}
          className="btn btn-primary mt-4 min-h-12 w-full"
        >
          {pending && sending === "website" ? "Placing order…" : "Place order"}
        </button>
        {settings.whatsapp && (
          <>
            <button
              type="submit"
              value="whatsapp"
              disabled={pending || problem || coupon.checking}
              className="btn btn-whatsapp mt-3 min-h-12 w-full"
            >
              <WhatsAppIcon className="size-5 shrink-0" />
              {pending && sending === "whatsapp" ? "Placing order…" : "Order on WhatsApp"}
            </button>
            <p className="mt-2 text-sm text-muted">
              With WhatsApp we save your order first. You then send it to us as a ready-made message.
            </p>
          </>
        )}
        <p className="mt-3 text-sm text-muted">
          By ordering you agree to our{" "}
          <Link href="/info/terms" className="underline">
            terms
          </Link>
          .
        </p>
      </section>
    </form>
  );
}
