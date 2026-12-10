import { Plus, Tags } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteCategoryAction } from "@/actions/shop-admin/catalog";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { AddCategoryForm, RenameCategoryForm } from "@/components/shop-admin/forms";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireShopRole } from "@/lib/auth/dal";
import { listCategories } from "@/services/shop";

export const metadata: Metadata = { title: "Categories · Multi-Tenant POS" };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="Categories"
        description="Group products so they are easy to find at the till."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Categories />
      </Suspense>
    </>
  );
}

async function Categories() {
  const user = await requireShopRole(["shop_admin"]);
  const categories = await listCategories(user.shop.id);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader
          title={`${categories.length} categor${categories.length === 1 ? "y" : "ies"}`}
          icon={Tags}
          description="Rename in place, or open a category to see its products"
        />
        {categories.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <span className="rounded-full bg-slate-100 p-3 text-slate-400">
              <Tags className="size-5" aria-hidden />
            </span>
            <p className="text-sm text-slate-500">No categories yet. Add your first one.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="bg-brand-50 text-brand-600 flex size-9 items-center justify-center rounded-lg">
                  <Tags className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <RenameCategoryForm id={c.id} name={c.name} />
                </div>
                <Link
                  href={`/shop/products?category=${c.id}&status=all`}
                  className="hover:bg-brand-50 hover:text-brand-700 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-slate-700"
                >
                  {c.productCount} product{c.productCount === 1 ? "" : "s"}
                </Link>
                <ConfirmActionForm
                  action={deleteCategoryAction}
                  fields={{ categoryId: c.id }}
                  label="Delete"
                  title={`Delete "${c.name}"?`}
                  warning={
                    c.productCount
                      ? `Its ${c.productCount} product(s) are kept and become uncategorised.`
                      : "This category has no products."
                  }
                  confirmLabel="Delete category"
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="lg:self-start">
        <CardHeader title="Add a category" icon={Plus} />
        <CardBody>
          <AddCategoryForm />
        </CardBody>
      </Card>
    </div>
  );
}
