import { revalidateTag } from "next/cache";
import { connection, type NextRequest } from "next/server";
import { CATALOG_TAG, getCachedVersion } from "@/lib/data/catalog";
import { getCatalogVersion } from "@/lib/data/orders";

/** The last number this server saw, and the last one it cleared the cache for. */
let lastSeen: number | null = null;
let lastCleared: number | null = null;

/**
 * Open pages ask for this number and refresh when it changes. It also notices
 * edits made directly in Supabase and clears the cache for them.
 *
 * Every page sends the version it was made from. A page older than the database
 * clears the cache too, for example right after a deploy, but only once per
 * version, so nobody can keep the cache empty by asking.
 */
export async function GET(request: NextRequest) {
  await connection();
  const made = Number(request.nextUrl.searchParams.get("made") ?? NaN);
  const [current, cached] = await Promise.all([getCatalogVersion(), getCachedVersion()]);
  const changed = current !== cached || (lastSeen !== null && current !== lastSeen);
  if (changed || (made < current && lastCleared !== current)) {
    revalidateTag(CATALOG_TAG, { expire: 0 });
    lastCleared = current;
  }
  lastSeen = current;
  return Response.json(
    { version: current },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=5" } },
  );
}
