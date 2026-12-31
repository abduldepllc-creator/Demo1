import { revalidateTag } from "next/cache";
import { connection } from "next/server";
import { CATALOG_TAG, getCachedVersion } from "@/lib/data/catalog";
import { getCatalogVersion } from "@/lib/data/orders";

/**
 * Open pages ask for this number and refresh when it changes. It also notices
 * edits made directly in Supabase and clears the cache for them.
 */
export async function GET() {
  await connection();
  const [current, cached] = await Promise.all([getCatalogVersion(), getCachedVersion()]);
  if (current !== cached) revalidateTag(CATALOG_TAG, { expire: 0 });
  return Response.json(
    { version: current },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=5" } },
  );
}
