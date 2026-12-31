"use client";

import { ArrowLeft, ArrowRight, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { uploadImage } from "@/lib/upload-image";

export type Photo = { url: string; alt: string };

const MAX = 12;

/** Product photos: upload several at once, drag or use the arrows to sort them. */
export function PhotoEditor({
  photos,
  onChange,
}: {
  photos: Photo[];
  onChange: (change: (photos: Photo[]) => Photo[]) => void;
}) {
  const [uploading, setUploading] = useState(0);
  const [problems, setProblems] = useState<string[]>([]);
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState(false);

  async function upload(list: FileList) {
    const room = MAX - photos.length - uploading;
    const files = [...list].slice(0, Math.max(0, room));
    setProblems(list.length > files.length ? [`A product can have ${MAX} photos.`] : []);
    setUploading((n) => n + files.length);
    // One after another, so photos keep their order and slow lines are not overloaded.
    for (const file of files) {
      try {
        const url = await uploadImage(file);
        onChange((current) => [...current, { url, alt: "" }]);
      } catch (error) {
        setProblems((current) => [...current, (error as Error).message]);
      }
      setUploading((n) => n - 1);
    }
  }

  const move = (from: number, to: number) =>
    onChange((current) => {
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  return (
    <div className="p-5 pt-2">
      <p className="mb-4 text-muted">The first photo is the main one. Drag photos to sort them.</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
        {photos.map((photo, index) => (
          <li
            key={photo.url + index}
            draggable
            onDragStart={() => setDragged(index)}
            onDragEnd={() => setDragged(null)}
            onDragOver={(event) => {
              if (dragged !== null) event.preventDefault();
            }}
            onDrop={(event) => {
              if (dragged === null) return;
              event.preventDefault();
              move(dragged, index);
              setDragged(null);
            }}
            className={`animate-rise overflow-hidden rounded-xl border border-line bg-white transition-opacity ${dragged === index ? "opacity-40" : ""}`}
          >
            <div className="relative aspect-square cursor-grab bg-surface">
              <Image
                src={photo.url}
                alt={photo.alt || `Photo ${index + 1}`}
                fill
                sizes="240px"
                draggable={false}
                className="object-contain"
              />
              {index === 0 && (
                <span className="absolute top-2 left-2 rounded-md bg-navy-900 px-2 py-0.5 text-sm font-semibold text-white">
                  Main
                </span>
              )}
            </div>
            <input
              aria-label={`Description of photo ${index + 1}`}
              placeholder="Describe the photo"
              maxLength={200}
              value={photo.alt}
              onChange={(event) => {
                const alt = event.target.value;
                onChange((current) => current.map((p, i) => (i === index ? { ...p, alt } : p)));
              }}
              className="min-h-10 w-full border-b border-line px-3 text-sm focus:outline-none focus-visible:bg-surface"
            />
            <div className="flex justify-between">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
                aria-label={`Move photo ${index + 1} forward`}
                className="icon-btn disabled:opacity-25"
              >
                <ArrowLeft aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => onChange((current) => current.filter((_, i) => i !== index))}
                aria-label={`Remove photo ${index + 1}`}
                className="icon-btn text-danger"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                disabled={index === photos.length - 1}
                onClick={() => move(index, index + 1)}
                aria-label={`Move photo ${index + 1} back`}
                className="icon-btn disabled:opacity-25"
              >
                <ArrowRight aria-hidden className="size-4" />
              </button>
            </div>
          </li>
        ))}
        {Array.from({ length: uploading }, (_, index) => (
          <li key={`uploading-${index}`} className="skeleton flex aspect-square items-center justify-center">
            <LoaderCircle aria-label="Uploading" className="size-7 animate-spin text-navy-700" />
          </li>
        ))}
        {photos.length + uploading < MAX && (
          <li className="min-h-44">
            <label
              onDragOver={(event) => {
                if (dragged !== null) return;
                event.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(event) => {
                setOver(false);
                if (dragged !== null) return;
                event.preventDefault();
                void upload(event.dataTransfer.files);
              }}
              className={`relative flex h-full min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-center font-medium transition-colors focus-within:border-navy-700 hover:border-navy-700 hover:text-navy-700 ${over ? "border-orange-500 bg-orange-500/10" : "border-line bg-surface text-muted"}`}
            >
              <ImagePlus aria-hidden className="size-7" />
              Choose or drop photos
              <input
                type="file"
                multiple
                aria-label="Add photos"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                onChange={(event) => {
                  if (event.target.files) void upload(event.target.files);
                  event.target.value = "";
                }}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </li>
        )}
      </ul>
      {problems.map((problem) => (
        <p key={problem} role="alert" className="mt-3 text-danger">
          {problem}
        </p>
      ))}
    </div>
  );
}
