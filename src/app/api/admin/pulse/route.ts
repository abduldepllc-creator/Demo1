import { isAdmin } from "@/lib/auth";
import { getPulse } from "@/lib/data/admin";

/** Asked every few seconds by the open admin panel to announce new orders. */
export async function GET() {
  if (!(await isAdmin())) return Response.json(null, { status: 401 });
  return Response.json(await getPulse());
}
