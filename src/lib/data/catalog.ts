import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { callDb } from "@/lib/db";
import type {
  Banner,
  Category,
  CategoryNode,
  Popup,
  Product,
  ProductList,
  ProductQuery,
  ProductCardData,
  Review,
  StoreReview,
  StoreSettings,
} from "@/types";

/**
 * Cached catalogue reads. Pages are served from the cache and refreshed in the
 * background about once a minute, so edits in Supabase appear by themselves.
 */
export const CATALOG_TAG = "catalog";

/**
 * Products also carry this tag, for orders that only change the stock. Refreshing
 * CATALOG_TAG in the background there would undo the immediate refresh after an
 * admin change, and pages would show the old price once more.
 */
export const STOCK_TAG = "stock";

export async function getStoreSettings(): Promise<StoreSettings> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return callDb<StoreSettings>("get_store_settings");
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return callDb<Category[]>("get_categories");
}

/** Categories nested to any depth. */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  const categories = await getCategories();
  const nodes = new Map(categories.map((c) => [c.id, { ...c, children: [] as CategoryNode[] }]));
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    if (node.parentId) nodes.get(node.parentId)?.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/** A category with its ancestors (for breadcrumbs) and direct children. */
export async function getCategoryContext(slug: string) {
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) return null;

  const ancestors: Category[] = [];
  let parentId = category.parentId;
  while (parentId) {
    const parent = categories.find((c) => c.id === parentId);
    if (!parent || ancestors.includes(parent)) break;
    ancestors.unshift(parent);
    parentId = parent.parentId;
  }
  return { category, ancestors, children: categories.filter((c) => c.parentId === category.id) };
}

export async function getProducts(query: ProductQuery): Promise<ProductList> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG, STOCK_TAG);
  return callDb<ProductList>("get_products", {
    p_category: query.category,
    p_search: query.search,
    p_min: query.min,
    p_max: query.max,
    p_in_stock: query.inStock,
    p_on_sale: query.onSale,
    p_featured: query.featured,
    p_slugs: query.slugs,
    p_exclude: query.exclude,
    p_sort: query.sort,
    p_limit: query.limit,
    p_offset: query.offset,
  });
}

export async function getProduct(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG, STOCK_TAG);
  return callDb<Product | null>("get_product", { p_slug: slug });
}

export async function getProductSlugs(limit?: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return callDb<{ slug: string; updatedAt: string }[]>("get_product_slugs", { p_limit: limit });
}

export async function getReviews(slug: string): Promise<Review[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return callDb<Review[]>("get_reviews", { p_slug: slug });
}

/** Real approved reviews of any product, newest first. */
export async function getLatestReviews(): Promise<StoreReview[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return callDb<StoreReview[]>("get_latest_reviews", { p_limit: 9 });
}

/** What sold most in the last 90 days. Empty until there are orders. */
export async function getBestSellers(limit: number): Promise<ProductCardData[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG, STOCK_TAG);
  return callDb<ProductCardData[]>("get_best_sellers", { p_limit: limit });
}

export async function getBanners(): Promise<Banner[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return callDb<Banner[]>("get_banners");
}

export async function getPopups(): Promise<Popup[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return callDb<Popup[]>("get_popups");
}

/** The catalogue version that the cached pages were made from. */
export async function getCachedVersion(): Promise<number> {
  "use cache";
  cacheLife("days");
  cacheTag(CATALOG_TAG);
  return callDb<number>("get_catalog_version");
}
