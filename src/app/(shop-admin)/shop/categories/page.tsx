import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteCategoryAction } from "@/actions/shop-admin/catalog";
import { ConfirmActionForm } from "@/components/shared/confirm-action-form";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/placeholder-page";
import { AddCategoryForm, RenameCategoryForm } from "@/components/shop-admin/forms";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyRow, Table, TBody, TD, TH, THead } from "@/components/ui/table";
import { requireShopRole } from "@/lib/auth/dal";
import { listCategories } from "@/services/shop";

export const metadata: Metadata = { title: "Categories · Multi-Tenant POS" };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader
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
        <Table>
          <THead>
            <tr>
              <TH>Name</TH>
              <TH className="text-right">Products</TH>
              <TH>
                <span className="sr-only">Delete</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {categories.length === 0 ? (
              <EmptyRow colSpan={3}>No categories yet.</EmptyRow>
            ) : (
              categories.map((c) => (
                <tr key={c.id}>
                  <TD>
                    <RenameCategoryForm id={c.id} name={c.name} />
                  </TD>
                  <TD className="text-right">
                    <Link
                      href={`/shop/products?category=${c.id}&status=all`}
                      className="hover:underline"
                    >
                      {c.productCount}
                    </Link>
                  </TD>
                  <TD className="text-right">
                    <ConfirmActionForm
                      action={deleteCategoryAction}
                      fields={{ categoryId: c.id }}
                      label="Delete"
                      warning={
                        c.productCount
                          ? `Its ${c.productCount} product(s) will become uncategorised.`
                          : "Delete this category?"
                      }
                    />
                  </TD>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </Card>
      <Card>
        <CardBody>
          <AddCategoryForm />
        </CardBody>
      </Card>
    </div>
  );
}
