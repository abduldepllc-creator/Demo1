/** The addresses to prebuild for a [slug] page. */
export async function slugParams(load: () => Promise<{ slug: string }[]>) {
  // Next.js needs at least one entry, also while the shop is still empty.
  const none = [{ slug: "none" }];
  // `next dev` prebuilds nothing, but asks for this list in a second process. The
  // local test database can only be open in one process, so it must not be read there.
  if (process.env.NODE_ENV === "development") return none;
  const items = await load();
  return items.length > 0 ? items.map(({ slug }) => ({ slug })) : none;
}
