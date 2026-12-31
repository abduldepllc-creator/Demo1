import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-editor";
import { PageFrame } from "@/components/admin/ui";
import { ADMIN_PATH } from "@/config/admin";
import { isUuid } from "@/lib/admin-utils";
import { categoryOptions } from "@/lib/category-options";
import { getAdminProduct, listRows } from "@/lib/data/admin";
import type { CategoryRow } from "@/types/admin";

export const metadata: Metadata = { title: "Edit product" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [product, categories] = await Promise.all([
    getAdminProduct(id),
    listRows<CategoryRow>("categories", { all: true }),
  ]);
  // Deleted a moment ago, maybe in another window.
  if (!product) redirect(`${ADMIN_PATH}/products`);
  // The key opens a fresh form whenever the saved product is different.
  return (
    <ProductEditor
      key={JSON.stringify(product)}
      product={product}
      categories={categoryOptions(categories.items)}
    />
  );
}

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageFrame title="Edit product">
      <Content params={params} />
    </PageFrame>
  );
}
