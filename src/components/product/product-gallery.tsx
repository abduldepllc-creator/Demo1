"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/types";

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [origin, setOrigin] = useState<string | null>(null);
  // The first photo shows at once; photos picked later slide in.
  const [changed, setChanged] = useState(false);
  const active = images[index];
  return (
    <div>
      <div
        // Moving the mouse over the photo zooms in on that spot.
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          const box = event.currentTarget.getBoundingClientRect();
          setOrigin(
            `${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`,
          );
        }}
        onPointerLeave={() => setOrigin(null)}
        className="relative isolate aspect-square overflow-hidden rounded-2xl bg-surface"
      >
        <div aria-hidden className="k-arm absolute inset-0 -z-10 opacity-15" />
        {active ? (
          <Image
            key={active.url}
            src={active.url}
            alt={active.alt}
            fill
            sizes="(min-width: 1024px) 560px, 85vw"
            loading="eager"
            fetchPriority="high"
            style={{ transformOrigin: origin ?? "center" }}
            className={`${changed ? "animate-rise" : ""} object-contain p-6 transition-[scale] duration-300 sm:p-10 ${origin ? "scale-180" : ""}`}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-muted">No photo of {name} yet</p>
        )}
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-3 overflow-x-auto p-0.5">
          {images.map((image, i) => (
            <li key={image.url}>
              <button
                type="button"
                aria-label={`Show photo ${i + 1} of ${images.length}`}
                aria-current={i === index}
                onClick={() => {
                  setIndex(i);
                  setChanged(true);
                }}
                className={`relative block size-20 overflow-hidden rounded-lg border-2 bg-surface ${i === index ? "border-navy-700" : "border-transparent hover:border-line"}`}
              >
                <Image src={image.url} alt="" fill sizes="80px" className="object-contain p-1.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
