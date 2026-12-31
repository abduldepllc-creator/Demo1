export function CountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    // The key restarts the little jump whenever the number changes.
    <span
      key={count}
      className="animate-pop absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-500 px-1 text-xs font-bold text-navy-950"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
