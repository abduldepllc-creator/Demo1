import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { ShopStatus, SubscriptionStatus } from "@/types/models";

export function ShopStatusBadge({ status }: { status: ShopStatus }) {
  return status === "active" ? (
    <Badge tone="success" dot>
      Active
    </Badge>
  ) : (
    <Badge tone="danger" dot>
      Suspended
    </Badge>
  );
}

const SUBSCRIPTION: Record<SubscriptionStatus, { label: string; tone: BadgeTone }> = {
  trialing: { label: "Trial", tone: "info" },
  active: { label: "Active", tone: "success" },
  past_due: { label: "Past due", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  expired: { label: "Expired", tone: "danger" },
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = Object.fromEntries(
  Object.entries(SUBSCRIPTION).map(([k, v]) => [k, v.label]),
) as Record<SubscriptionStatus, string>;

export function SubscriptionStatusBadge({ status }: { status: SubscriptionStatus | null }) {
  if (!status) return <Badge>None</Badge>;
  const { label, tone } = SUBSCRIPTION[status];
  return <Badge tone={tone}>{label}</Badge>;
}
