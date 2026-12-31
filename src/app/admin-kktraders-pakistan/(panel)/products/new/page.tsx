import type { Metadata } from "next";
import { ProductEditor } from "@/components/admin/product-editor";
import { PageFrame } from "@/components/admin/ui";
import { categoryOptions } from "@/lib/category-options";
import { listRows } from "@/lib/data/admin";
import type { CategoryRow } from "@/types/admin";

export const metadata: Metadata = { title: "Add product" };

async function Content() {
  const { items } = await listRows<CategoryRow>("categories", { all: true });
  return <ProductEditor product={null} categories={categoryOptions(items)} />;
}

export default function NewProductPage() {
  return (
    <PageFrame title="Add product">
      <Content />
    </PageFrame>
  );
}
