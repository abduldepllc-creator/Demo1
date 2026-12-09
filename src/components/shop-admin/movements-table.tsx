import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils/format";
import type { MovementRow } from "@/services/shop";
import type { InventoryMovementType } from "@/types/models";

const TYPE: Record<InventoryMovementType, { label: string; tone: BadgeTone }> = {
  purchase: { label: "Received", tone: "success" },
  adjustment: { label: "Stock count", tone: "info" },
  damage: { label: "Damaged", tone: "danger" },
  sale: { label: "Sold", tone: "neutral" },
  sale_void: { label: "Sale voided", tone: "warning" },
};

export function MovementsTable({
  movements,
  compact = false,
}: {
  movements: MovementRow[];
  compact?: boolean;
}) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>When</TH>
          {compact ? null : <TH>Product</TH>}
          <TH>Type</TH>
          <TH className="text-right">Change</TH>
          {compact ? null : <TH>By</TH>}
          {compact ? null : <TH>Note</TH>}
        </tr>
      </THead>
      <TBody>
        {movements.length === 0 ? (
          <EmptyRow colSpan={compact ? 3 : 6}>No stock movements yet.</EmptyRow>
        ) : (
          movements.map((m) => (
            <tr key={m.id}>
              <TD className="whitespace-nowrap text-slate-500">{formatDateTime(m.created_at)}</TD>
              {compact ? null : (
                <TD>
                  <Link href={`/shop/products/${m.product_id}`} className="hover:underline">
                    {m.productName}
                  </Link>
                </TD>
              )}
              <TD>
                <Badge tone={TYPE[m.movement_type].tone}>{TYPE[m.movement_type].label}</Badge>
              </TD>
              <TD
                className={`text-right font-medium tabular-nums ${m.quantity_change < 0 ? "text-red-700" : "text-emerald-700"}`}
              >
                {m.quantity_change > 0 ? "+" : ""}
                {m.quantity_change} {m.unit}
              </TD>
              {compact ? null : <TD>{m.createdByName ?? "—"}</TD>}
              {compact ? null : (
                <TD className="max-w-xs truncate text-xs text-slate-500">
                  {m.sale_id ? (
                    <Link href={`/shop/sales/${m.sale_id}`} className="hover:underline">
                      View sale
                    </Link>
                  ) : (
                    (m.note ?? "")
                  )}
                </TD>
              )}
            </tr>
          ))
        )}
      </TBody>
    </Table>
  );
}
