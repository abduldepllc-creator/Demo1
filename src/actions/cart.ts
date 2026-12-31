"use server";

import { z } from "zod";
import { getProduct, getProducts } from "@/lib/data/catalog";
import { getCartVariants } from "@/lib/data/orders";

/** Current price and stock for the variants in a cart. */
export async function fetchCartVariants(ids: string[]) {
  const parsed = z.array(z.uuid()).max(100).safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return [];
  return getCartVariants(parsed.data);
}

/** Products for the wishlist and "recently viewed", in the given order. */
export async function fetchProductCards(slugs: string[]) {
  const parsed = z.array(z.string().max(200)).max(100).safeParse(slugs);
  if (!parsed.success || parsed.data.length === 0) return [];
  const { items } = await getProducts({ slugs: parsed.data, limit: 100 });
  return items.sort((a, b) => parsed.data.indexOf(a.slug) - parsed.data.indexOf(b.slug));
}

/** The full product for the quick view window. */
export async function fetchProduct(slug: string) {
  return typeof slug === "string" && slug.length <= 200 ? getProduct(slug) : null;
}
