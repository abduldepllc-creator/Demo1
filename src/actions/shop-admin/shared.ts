import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireShopRole } from "@/lib/auth/dal";
import { logActivity } from "@/services/platform";
import type { Json } from "@/types/database";

/** Every Shop Admin action starts here. Use `user.shop.id`, never a shop id from the form. */
export const requireShopAdmin = () => requireShopRole(["shop_admin"]);

/** Shop pages and the POS show the same products, stock and settings: refresh both. */
export function refreshShopPages() {
  revalidatePath("/shop", "layout");
  revalidatePath("/pos", "layout");
}

export const idField = (name: string) => z.object({ [name]: z.uuid() });

export async function logShopActivity(
  user: { id: string; shop: { id: string } },
  action: string,
  entity: { type: string; id: string },
  metadata: Record<string, Json> = {},
) {
  await logActivity({
    actorId: user.id,
    shopId: user.shop.id,
    action,
    entityType: entity.type,
    entityId: entity.id,
    metadata,
  });
}
