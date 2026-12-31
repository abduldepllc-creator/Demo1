"use client";

import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/utils";

/** On phones, keeps the price and the cart button in reach once the real
 *  buttons have been scrolled away. */
export function StickyBuyBar({
  name,
  price,
  disabled,
  onAdd,
}: {
  name: string;
  price: number;
  disabled: boolean;
  onAdd: () => void;
}) {
  const marker = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
    );
    if (marker.current) observer.observe(marker.current);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div ref={marker} />
      <div
        inert={!visible}
        className={`fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-white px-4 py-3 shadow-[0_-10px_30px_-15px_rgb(7_20_58/0.4)] transition-transform duration-300 ease-snap lg:hidden ${visible ? "" : "translate-y-full"}`}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-muted">{name}</p>
          <p className="text-lg font-bold">{formatPrice(price)}</p>
        </div>
        <button type="button" disabled={disabled} onClick={onAdd} className="btn btn-primary">
          {disabled ? "Sold out" : "Add to cart"}
        </button>
      </div>
    </>
  );
}
