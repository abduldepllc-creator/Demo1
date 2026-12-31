import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { infoSlugs } from "@/content/info-pages";
import { getCategories, getProductSlugs } from "@/lib/data/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([getCategories(), getProductSlugs()]);
  return [
    { url: site.url, priority: 1 },
    { url: `${site.url}/products`, priority: 0.9 },
    ...categories.map((c) => ({ url: `${site.url}/category/${c.slug}`, priority: 0.8 })),
    ...products.map((p) => ({ url: `${site.url}/product/${p.slug}`, lastModified: p.updatedAt })),
    ...["/contact", "/track-order", ...infoSlugs.map((slug) => `/info/${slug}`)].map((path) => ({
      url: site.url + path,
      priority: 0.3,
    })),
  ];
}
