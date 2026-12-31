"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? "Link copied" : `Share ${title}`}
      onClick={async () => {
        const url = window.location.href;
        try {
          if (navigator.share) await navigator.share({ title, url });
          else {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }
        } catch {
          // The visitor closed the share window.
        }
      }}
      className="icon-btn border border-line text-muted"
    >
      {copied ? (
        <Check aria-hidden className="size-5 text-success" />
      ) : (
        <Share2 aria-hidden className="size-5" />
      )}
    </button>
  );
}
