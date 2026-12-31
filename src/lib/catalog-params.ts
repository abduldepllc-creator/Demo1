import { PRODUCTS_PER_PAGE } from "@/config/site";
import type { ProductQuery, ProductSort } from "@/types";

/** Turns the page address into a product query and back. */

export type SearchParams = Record<string, string | string[] | undefined>;

export type CatalogParams = {
  q: string;
  sort: ProductSort | "";
  min: number | undefined;
  max: number | undefined;
  stock: boolean;
  sale: boolean;
  page: number;
};

export const sortOptions: { value: ProductSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "best-selling", label: "Best selling" },
  { value: "top-rated", label: "Top rated" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

const MAX_PRICE = 100_000_000;

export function parseCatalogParams(raw: SearchParams): CatalogParams {
  const text = (key: string) => {
    const value = raw[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const amount = (key: string) =>
    /^\d+$/.test(text(key)) ? Math.min(Number(text(key)), MAX_PRICE) : undefined;
  return {
    q: text("q").slice(0, 100),
    sort: sortOptions.find((option) => option.value === text("sort"))?.value ?? "",
    min: amount("min"),
    max: amount("max"),
    stock: text("stock") === "1",
    sale: text("sale") === "1",
    page: Math.min(Math.max(amount("page") ?? 1, 1), 10_000),
  };
}

export function toProductQuery(params: CatalogParams, category?: string): ProductQuery {
  return {
    category,
    search: params.q || undefined,
    min: params.min,
    max: params.max,
    inStock: params.stock || undefined,
    onSale: params.sale || undefined,
    sort: params.sort || (params.q ? "relevance" : "newest"),
    limit: PRODUCTS_PER_PAGE,
    offset: (params.page - 1) * PRODUCTS_PER_PAGE,
  };
}

/** The address for the same listing with some values changed. */
export function catalogHref(basePath: string, params: CatalogParams, changes: Partial<CatalogParams> = {}) {
  // Any change other than the page itself goes back to page 1.
  const next = { ...params, page: 1, ...changes };
  const search = new URLSearchParams();
  if (next.q) search.set("q", next.q);
  if (next.sort) search.set("sort", next.sort);
  if (next.min) search.set("min", String(next.min));
  if (next.max) search.set("max", String(next.max));
  if (next.stock) search.set("stock", "1");
  if (next.sale) search.set("sale", "1");
  if (next.page > 1) search.set("page", String(next.page));
  const query = search.toString();
  return query ? `${basePath}?${query}` : basePath;
}
