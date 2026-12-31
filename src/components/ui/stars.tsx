import { Star } from "lucide-react";

export function Stars({ rating, className = "size-4" }: { rating: number; className?: string }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="relative inline-flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="relative">
          <Star aria-hidden className={`${className} text-line`} fill="currentColor" />
          <span
            className="absolute inset-0 overflow-hidden"
            style={{ width: `${Math.max(0, Math.min(1, rating - n + 1)) * 100}%` }}
          >
            <Star aria-hidden className={`${className} max-w-none text-gold-400`} fill="currentColor" />
          </span>
        </span>
      ))}
    </span>
  );
}
