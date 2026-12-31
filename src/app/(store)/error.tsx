"use client";

import { useEffect } from "react";

export default function StoreError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="container-page pt-10">
      <div className="rounded-2xl bg-surface px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold">This page did not load</h1>
        <p className="mt-2 text-muted">The problem is on our side. Your cart is safe.</p>
        <button type="button" onClick={reset} className="btn btn-dark mt-6">
          Try again
        </button>
      </div>
    </div>
  );
}
