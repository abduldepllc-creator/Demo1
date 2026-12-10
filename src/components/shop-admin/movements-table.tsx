import {
  ArrowDownToLine,
  ClipboardCheck,
  PackageX,
  RotateCcw,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { cn } from "@/lib/utils/cn";
import { formatDateTime } from "@/lib/utils/format";
import type { MovementRow } from "@/services/shop";
import type { InventoryMovementType } from "@/types/models";

const TYPE: Record<InventoryMovementType, { label: string; icon: LucideIcon; color: string }> = {
  purchase: { label: "Received", icon: ArrowDownToLine, color: "bg-emerald-50 text-emerald-600" },
  adjustment: { label: "Stock count", icon: ClipboardCheck, color: "bg-sky-50 text-sky-600" },
  damage: { label: "Damaged", icon: PackageX, color: "bg-rose-50 text-rose-600" },
  sale: { label: "Sold", icon: ShoppingCart, color: "bg-slate-100 text-slate-600" },
  sale_void: { label: "Sale voided", icon: RotateCcw, color: "bg-amber-50 text-amber-600" },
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
          <TH>Type</TH>
          {compact ? null : <TH>Product</TH>}
          <TH className="text-right">Change</TH>
          <TH>When</TH>
          {compact ? null : <TH>By</TH>}
          {compact ? null : <TH>Note</TH>}
        </tr>
      </THead>
      <TBody>
        {movements.length === 0 ? (
          <EmptyRow colSpan={compact ? 3 : 6}>No stock movements yet.</EmptyRow>
        ) : (
          movements.map((m) => {
            const { label, icon: Icon, color } = TYPE[m.movement_type];
            return (
              <tr key={m.id}>
                <TD>
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className={cn("rounded-md p-1.5", color)}>
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="font-medium text-slate-700">{label}</span>
                  </span>
                </TD>
                {compact ? null : (
                  <TD>
                    <Link
                      href={`/shop/products/${m.product_id}`}
                      className="hover:text-brand-700 whitespace-nowrap"
                    >
                      {m.productName}
                    </Link>
                  </TD>
                )}
                <TD
                  className={cn(
                    "text-right font-semibold whitespace-nowrap tabular-nums",
                    m.quantity_change < 0 ? "text-rose-600" : "text-emerald-600",
                  )}
                >
                  {m.quantity_change > 0 ? "+" : ""}
                  {m.quantity_change} {m.unit}
                </TD>
                <TD className="text-xs whitespace-nowrap text-slate-500">
                  {formatDateTime(m.created_at)}
                </TD>
                {compact ? null : <TD className="whitespace-nowrap">{m.createdByName ?? "—"}</TD>}
                {compact ? null : (
                  <TD className="max-w-xs truncate text-xs text-slate-500">
                    {m.sale_id ? (
                      <Link
                        href={`/shop/sales/${m.sale_id}`}
                        className="text-brand-600 font-medium hover:underline"
                      >
                        View sale
                      </Link>
                    ) : (
                      (m.note ?? "")
                    )}
                  </TD>
                )}
              </tr>
            );
          })
        )}
      </TBody>
    </Table>
  );
}
