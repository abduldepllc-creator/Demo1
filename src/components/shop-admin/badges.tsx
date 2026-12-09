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
  if (stock <= 0) return <Badge tone="danger">Out · {text}</Badge>;
  if (stock <= threshold) return <Badge tone="warning">Low · {text}</Badge>;
  return <Badge tone="success">{text}</Badge>;
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  return status === "completed" ? (
    <Badge tone="success">Completed</Badge>
  ) : (
    <Badge tone="danger">Voided</Badge>
  );
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  mobile: "Mobile",
  other: "Other",
};
