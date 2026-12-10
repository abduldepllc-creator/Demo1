import { Badge } from "@/components/ui/badge";
import type { PaymentMethod, SaleStatus } from "@/types/models";

export function StockBadge({
  trackStock,
  stock,
  threshold,
  unit,
}: {
  trackStock: boolean;
  stock: number;
  threshold: number;
  unit: string;
}) {
  if (!trackStock) return <Badge>Not tracked</Badge>;
  const text = `${stock} ${unit}`;
  if (stock <= 0)
    return (
      <Badge tone="danger" dot>
        Out · {text}
      </Badge>
    );
  if (stock <= threshold)
    return (
      <Badge tone="warning" dot>
        Low · {text}
      </Badge>
    );
  return (
    <Badge tone="success" dot>
      {text}
    </Badge>
  );
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  return status === "completed" ? (
    <Badge tone="success" dot>
      Completed
    </Badge>
  ) : (
    <Badge tone="danger" dot>
      Voided
    </Badge>
  );
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  mobile: "Mobile",
  other: "Other",
};

/** Small coloured pill for a payment method. */
export function PaymentBadge({ method }: { method: PaymentMethod }) {
  const tone = { cash: "success", card: "info", mobile: "brand", other: "neutral" } as const;
  return <Badge tone={tone[method]}>{PAYMENT_LABELS[method]}</Badge>;
}
