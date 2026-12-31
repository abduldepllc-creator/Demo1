"use client";

import { Check, Copy, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { SpeedLines } from "@/components/effects/speed-lines";
import { NewsletterForm } from "@/components/ui/newsletter-form";
import { useCart } from "@/stores/cart";
import type { Popup } from "@/types";

export const themeClass = {
  navy: "on-navy bg-navy-900 text-white",
  orange: "bg-orange-500 text-navy-950",
  light: "bg-white text-ink",
};

function CouponCode({ code }: { code: string }) {
  const setCoupon = useCart((state) => state.setCoupon);
  const [used, setUsed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        setCoupon(code);
        setUsed(true);
        void navigator.clipboard?.writeText(code).catch(() => {});
      }}
      className="inline-flex min-h-11 items-center gap-3 rounded-lg border-2 border-dashed border-current/60 px-4 font-display text-xl font-semibold tracking-wider hover:border-current"
    >
      {code}
      {used ? <Check aria-hidden className="size-5" /> : <Copy aria-hidden className="size-5" />}
      <span className="font-sans text-sm font-medium tracking-normal">
        {used ? "Added to checkout" : "Use code"}
      </span>
    </button>
  );
}

/** What a popup looks like. Also used for the preview in the admin panel. */
export function PopupCard({
  popup,
  onClose,
}: {
  popup: Omit<Popup, "id" | "version" | "trigger" | "triggerValue" | "frequency" | "pages">;
  onClose: () => void;
}) {
  const { type, title, body, imageUrl, couponCode, ctaLabel, ctaHref, position, theme } = popup;
  const cta = type !== "newsletter" && ctaLabel && ctaHref && (
    <Link
      href={ctaHref}
      onClick={onClose}
      className={`btn ${theme === "orange" ? "btn-dark" : "btn-primary"}`}
    >
      {ctaLabel}
    </Link>
  );
  const close = (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      className="absolute top-2 right-2 z-10 inline-flex size-11 items-center justify-center rounded-lg hover:bg-current/10"
    >
      <X aria-hidden className="size-5" />
    </button>
  );

  if (position === "bar") {
    return (
      <div
        className={`relative flex flex-wrap items-center justify-center gap-x-6 gap-y-3 px-14 py-4 shadow-2xl ${themeClass[theme]}`}
      >
        <p>
          <strong className="font-display text-lg font-semibold">{title}</strong>
          {body && <span className="ml-2 opacity-90">{body}</span>}
        </p>
        {type === "coupon" && couponCode && <CouponCode code={couponCode} />}
        {type === "newsletter" && (
          <div className="w-full max-w-sm">
            <NewsletterForm button={ctaLabel || undefined} dark={theme === "orange"} />
          </div>
        )}
        {cta}
        {close}
      </div>
    );
  }

  const wide = position === "center" && imageUrl;
  return (
    // Measures its own width, so the narrow preview in the admin panel looks right too.
    <div className={`@container relative isolate overflow-hidden rounded-2xl ${themeClass[theme]}`}>
      {theme === "navy" && (
        <>
          <div aria-hidden className="aurora -z-10" />
          <div className="absolute inset-0 -z-10">
            <SpeedLines />
          </div>
        </>
      )}
      <div className={wide ? "grid @lg:grid-cols-2" : ""}>
        {imageUrl && (
          <div className={`relative ${position === "center" ? "h-48 @lg:h-auto @lg:min-h-80" : "h-36"}`}>
            <div aria-hidden className={`${theme === "orange" ? "k-arm-navy" : "k-arm"} absolute inset-0`} />
            <Image
              src={imageUrl}
              alt=""
              fill
              sizes="360px"
              className="animate-float object-contain p-4 drop-shadow-2xl"
            />
          </div>
        )}
        <div className="flex flex-col items-start justify-center gap-4 p-7 sm:p-8">
          <h2 className={`font-semibold italic ${position === "center" ? "text-3xl" : "pr-8 text-2xl"}`}>
            {title}
          </h2>
          {body && <p className="whitespace-pre-line opacity-90">{body}</p>}
          {type === "coupon" && couponCode && <CouponCode code={couponCode} />}
          {type === "newsletter" && (
            <NewsletterForm button={ctaLabel || undefined} dark={theme === "orange"} />
          )}
          {cta}
        </div>
      </div>
      {close}
    </div>
  );
}
