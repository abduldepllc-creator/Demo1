import type { CategoryRow } from "@/types/admin";

type Item = Pick<CategoryRow, "id" | "parent_id" | "name">;

/** Categories for a select box, with the full path as label: "Fashion / Men". */
export function categoryOptions(categories: Item[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const path = (category: Item): string => {
    const names = [category.name];
    let parent = category.parent_id ? byId.get(category.parent_id) : undefined;
    while (parent && names.length < 10) {
      names.unshift(parent.name);
      parent = parent.parent_id ? byId.get(parent.parent_id) : undefined;
    }
    return names.join(" / ");
  };
  return categories
    .map((category) => ({ value: category.id, label: path(category) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Every category directly followed by the ones inside it. */
export function inTreeOrder(categories: CategoryRow[], parent: string | null = null): CategoryRow[] {
  return categories
    .filter((category) => category.parent_id === parent)
    .flatMap((category) => [category, ...inTreeOrder(categories, category.id)]);
}
