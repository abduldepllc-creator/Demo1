import { discountPercent, formatPrice } from "@/lib/utils";

export function Price({
  price,
  compareAt,
  large = false,
}: {
  price: number;
  compareAt: number | null;
  large?: boolean;
}) {
  const discount = discountPercent(price, compareAt);
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={large ? "font-display text-3xl font-semibold" : "text-lg font-bold"}>
        {formatPrice(price)}
      </span>
      {discount > 0 && (
        <>
          <span className={large ? "text-lg text-muted" : "text-sm text-muted"}>
            <span className="sr-only">Was </span>
            <s>{formatPrice(compareAt!)}</s>
          </span>
          {large && <span className="font-semibold text-orange-700">Save {discount}%</span>}
        </>
      )}
    </p>
  );
}
