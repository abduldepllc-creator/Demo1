import type { NextRequest } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getCustomers, getOrders, listRows } from "@/lib/data/admin";
import type { SubscriberRow } from "@/types/admin";

function cell(value: unknown) {
  let text = String(value ?? "");
  // Excel would run a customer's text as a formula if it starts like one.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

/** Downloads a list as a spreadsheet file. */
export async function GET(request: NextRequest) {
  if (!(await isAdmin())) return new Response("Log in again.", { status: 401 });
  const type = request.nextUrl.searchParams.get("type");
  const rows =
    type === "orders"
      ? (await getOrders({ all: true })).items
      : type === "customers"
        ? (await getCustomers({ all: true })).items
        : type === "subscribers"
          ? (await listRows<SubscriberRow>("subscribers", { all: true })).items
          : null;
  if (!rows) return new Response("Unknown list.", { status: 400 });

  const columns = Object.keys(rows[0] ?? {}).filter((key) => key !== "id");
  const lines = [columns, ...rows.map((row) => columns.map((key) => row[key as keyof typeof row]))];
  // The first character tells Excel that the file is UTF-8.
  return new Response("\ufeff" + lines.map((line) => line.map(cell).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
