"use client";

import { Expand } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRef, useState } from "react";
import type { ProductImage } from "@/types";

// Downloaded when a photo is opened.
const PhotoViewer = dynamic(() => import("./photo-viewer").then((m) => m.PhotoViewer));

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [origin, setOrigin] = useState<string | null>(null);
  // The first photo shows at once; photos picked later slide in.
  const [changed, setChanged] = useState(false);
  const [viewing, setViewing] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const active = images[index];

  function show(next: number) {
    setIndex((next + images.length) % images.length);
    setChanged(true);
  }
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
        // Swiping sideways shows the next photo.
        onTouchStart={({ touches }) => {
          touchStart.current =
            touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
        }}
        onTouchEnd={({ changedTouches }) => {
          const touch = changedTouches[0];
          if (!touchStart.current || images.length < 2) return;
          const x = touch.clientX - touchStart.current.x;
          const y = touch.clientY - touchStart.current.y;
          if (Math.abs(x) > 45 && Math.abs(x) > 2 * Math.abs(y)) show(index + (x < 0 ? 1 : -1));
        }}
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
        {active && (
          <button
            type="button"
            onClick={() => setViewing(true)}
            aria-label="Open photo in full size"
            className="absolute inset-0 flex cursor-zoom-in items-end justify-end p-3"
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-white/90 text-navy-900 shadow">
              <Expand aria-hidden className="size-5" />
            </span>
          </button>
        )}
        {images.length > 1 && (
          <p aria-hidden className="absolute bottom-4 left-4 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold shadow lg:hidden">
            {index + 1} / {images.length}
          </p>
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
                onClick={() => show(i)}
                className={`relative block size-20 overflow-hidden rounded-lg border-2 bg-surface ${i === index ? "border-navy-700" : "border-transparent hover:border-line"}`}
              >
                <Image src={image.url} alt="" fill sizes="80px" className="object-contain p-1.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {viewing && <PhotoViewer images={images} name={name} start={index} onClose={() => setViewing(false)} />}
    </div>
  );
}
