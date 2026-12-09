import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { formatDateTime, humanizeAction } from "@/lib/utils/format";
import type { ActivityEntry } from "@/services/platform";
import type { Json } from "@/types/database";

function toneFor(action: string): BadgeTone {
  if (/deleted|suspended/.test(action)) return "danger";
  if (/created|reactivated/.test(action)) return "success";
  if (/updated/.test(action)) return "info";
  return "neutral";
}

/** Shows simple metadata (name, reason, plan, …) as "key: value" text. */
function describe(metadata: Json): string {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  return Object.entries(metadata)
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${String(v)}`)
    .join(" · ");
}

export function ActivityTable({ entries }: { entries: ActivityEntry[] }) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>When</TH>
          <TH>Action</TH>
          <TH>Shop</TH>
          <TH>By</TH>
          <TH>Details</TH>
        </tr>
      </THead>
      <TBody>
        {entries.length === 0 ? (
          <EmptyRow colSpan={5}>No activity recorded.</EmptyRow>
        ) : (
          entries.map((entry) => (
            <tr key={entry.id}>
              <TD className="whitespace-nowrap text-slate-500">
                {formatDateTime(entry.createdAt)}
              </TD>
              <TD>
                <Badge tone={toneFor(entry.action)}>{humanizeAction(entry.action)}</Badge>
              </TD>
              <TD>
                {entry.shop ? (
                  <Link href={`/admin/shops/${entry.shop.id}`} className="hover:underline">
                    {entry.shop.name}
                  </Link>
                ) : (
                  <span className="text-slate-400">Platform</span>
                )}
              </TD>
              <TD>{entry.actor ? entry.actor.fullName || entry.actor.email : "—"}</TD>
              <TD className="max-w-md text-xs text-slate-500">{describe(entry.metadata)}</TD>
            </tr>
          ))
        )}
      </TBody>
    </Table>
  );
}
