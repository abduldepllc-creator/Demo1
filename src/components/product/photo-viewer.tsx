"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ProductImage } from "@/types";

/** Photos on the whole screen. Swipe or use the arrows; tap to look closer. */
export function PhotoViewer({
  images,
  name,
  start,
  onClose,
}: {
  images: ProductImage[];
  name: string;
  start: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
    strip.current?.scrollTo({ left: strip.current.clientWidth * start, behavior: "instant" });
  }, [start]);

  const go = (step: number) => {
    const row = strip.current;
    if (!row) return;
    const next = (index + step + images.length) % images.length;
    row.scrollTo({ left: row.clientWidth * next, behavior: "smooth" });
  };
  const arrow =
    "absolute top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-navy-900 shadow-lg hover:bg-gold-400 sm:flex";

  return (
    <dialog
      ref={dialog}
      aria-label={`Photos of ${name}`}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(1);
        if (event.key === "ArrowLeft") go(-1);
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0"
    >
      <div
        ref={strip}
        onScroll={({ currentTarget: row }) => {
          const next = Math.round(row.scrollLeft / row.clientWidth);
          if (next === index) return;
          setIndex(next);
          setZoomed(false);
        }}
        className={`flex h-full snap-x snap-mandatory [scrollbar-width:none] ${zoomed ? "overflow-hidden" : "overflow-x-auto"}`}
      >
        {images.map((image, i) => (
          <div key={image.url} className="h-full w-full shrink-0 snap-center overflow-auto">
            <button
              type="button"
              aria-label={zoomed ? "Smaller" : "Look closer"}
              onClick={({ currentTarget: button, clientX, clientY }) => {
                const box = button.getBoundingClientRect();
                const [x, y] = [(clientX - box.left) / box.width, (clientY - box.top) / box.height];
                const byKeyboard = clientX === 0 && clientY === 0;
                flushSync(() => setZoomed(!zoomed));
                // The tapped spot moves to the middle of the screen.
                const frame = button.parentElement!;
                frame.scrollTo({
                  left: button.offsetWidth * (byKeyboard ? 0.5 : x) - frame.clientWidth / 2,
                  top: button.offsetHeight * (byKeyboard ? 0.5 : y) - frame.clientHeight / 2,
                  behavior: "instant",
                });
              }}
              className={`relative block ${zoomed && i === index ? "size-[220%] cursor-zoom-out" : "size-full cursor-zoom-in"}`}
            >
              {Math.abs(i - index) < 2 && (
                <Image src={image.url} alt={image.alt} fill sizes="100vw" className="object-contain p-4 sm:p-12" />
              )}
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        autoFocus
        onClick={() => dialog.current?.close()}
        aria-label="Close"
        className="absolute top-3 right-3 flex size-12 items-center justify-center rounded-full bg-navy-900 text-white shadow-lg hover:bg-navy-700"
      >
        <X aria-hidden className="size-6" />
      </button>
      {images.length > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${arrow} left-4`}>
            <ChevronLeft aria-hidden className="size-6" />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${arrow} right-4`}>
            <ChevronRight aria-hidden className="size-6" />
          </button>
          <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-navy-900 px-4 py-1.5 font-semibold text-white">
            {index + 1} / {images.length}
          </p>
        </>
      )}
    </dialog>
  );
}
