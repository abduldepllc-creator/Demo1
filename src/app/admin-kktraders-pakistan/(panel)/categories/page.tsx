import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/resources";
import { PageFrame } from "@/components/admin/ui";
import { categoryOptions, inTreeOrder } from "@/lib/category-options";
import { listRows } from "@/lib/data/admin";
import type { CategoryRow } from "@/types/admin";

export const metadata: Metadata = { title: "Categories" };

async function Content() {
  const { items } = await listRows<CategoryRow>("categories", { all: true });
  return <CategoryManager rows={inTreeOrder(items)} parents={categoryOptions(items)} />;
}

export default function CategoriesPage() {
  return (
    <PageFrame title="Categories" text="Add as many as you like. A category can sit inside another one.">
      <Content />
    </PageFrame>
  );
}
