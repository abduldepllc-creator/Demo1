import type { NextRequest } from "next/server";
import { getProducts } from "@/lib/data/catalog";

/** Suggestions for the search box. */
export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? "";
  if (search.length < 2) return Response.json({ items: [], total: 0 });
  return Response.json(await getProducts({ search, sort: "relevance", limit: 6 }));
}
