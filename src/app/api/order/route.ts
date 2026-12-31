import type { NextRequest } from "next/server";
import { z } from "zod";
import { getOrder, trackOrder } from "@/lib/data/orders";
import { trackOrderSchema } from "@/lib/validation";

const byToken = z.object({ token: z.uuid() });

/** Open order pages ask here for the current state, so a change in the admin
 *  panel shows up within seconds. The details travel in the body, not in the
 *  address, so they do not end up in logs. */
export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const link = byToken.safeParse(body);
  const search = trackOrderSchema.safeParse(body);
  if (!link.success && !search.success) return Response.json(null, { status: 400 });
  const order = link.success
    ? await getOrder(link.data.token)
    : await trackOrder(search.data!.orderNumber, search.data!.phone);
  return Response.json(order, { headers: { "Cache-Control": "no-store" } });
}
