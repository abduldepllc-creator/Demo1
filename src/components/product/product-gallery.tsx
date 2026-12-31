"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/types";

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const active = images[index];
  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
        {active ? (
          <Image
            key={active.url}
            src={active.url}
            alt={active.alt}
            fill
            sizes="(min-width: 1024px) 600px, 100vw"
            loading="eager"
            fetchPriority="high"
            className="object-contain p-6 sm:p-10"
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
                onClick={() => setIndex(i)}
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
