"use server";

import { redirect } from "next/navigation";
import { echoValues, fieldErrors, toFormError, type FormState } from "@/lib/forms";
import { categorySchema, productSchema } from "@/lib/validations/shop";
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  renameCategory,
  updateProduct,
} from "@/services/shop";
import { idField, logShopActivity, refreshShopPages, requireShopAdmin } from "./shared";

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
export async function createProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData);
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  let productId: string;
  try {
    productId = await createProduct(user.shop.id, user.id, parsed.data);
    await logShopActivity(
      user,
      "product.created",
      { type: "product", id: productId },
      {
        name: parsed.data.name,
      },
    );
  } catch (error) {
    return toFormError(error, values);
  }
  refreshShopPages();
  redirect(`/shop/products/${productId}?saved=created`);
}

export async function updateProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const values = echoValues(formData);
  const id = idField("productId").safeParse(Object.fromEntries(formData));
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!id.success) return { error: "Invalid request" };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    await updateProduct(user.shop.id, id.data.productId as string, parsed.data);
  } catch (error) {
    return toFormError(error, values);
  }
  refreshShopPages();
  return { ok: true, message: "Product saved." };
}

export async function deleteProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const id = idField("productId").safeParse(Object.fromEntries(formData));
  if (!id.success) return { error: "Invalid request" };
  const productId = id.data.productId as string;

  try {
    const name = await deleteProduct(user.shop.id, productId);
    await logShopActivity(user, "product.deleted", { type: "product", id: productId }, { name });
  } catch (error) {
    return toFormError(error);
  }
  refreshShopPages();
  redirect("/shop/products?deleted=1");
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
export async function createCategoryAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { fieldErrors: fieldErrors(parsed.error), values: echoValues(formData) };
  try {
    await createCategory(user.shop.id, parsed.data.name);
  } catch (error) {
    return toFormError(error, echoValues(formData));
  }
  refreshShopPages();
  return { ok: true, message: `Category "${parsed.data.name}" added.` };
}

export async function renameCategoryAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const id = idField("categoryId").safeParse(Object.fromEntries(formData));
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!id.success) return { error: "Invalid request" };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  try {
    await renameCategory(user.shop.id, id.data.categoryId as string, parsed.data.name);
  } catch (error) {
    return toFormError(error);
  }
  refreshShopPages();
  return { ok: true, message: "Renamed." };
}

export async function deleteCategoryAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireShopAdmin();
  const id = idField("categoryId").safeParse(Object.fromEntries(formData));
  if (!id.success) return { error: "Invalid request" };
  try {
    await deleteCategory(user.shop.id, id.data.categoryId as string);
  } catch (error) {
    return toFormError(error);
  }
  refreshShopPages();
  return { ok: true, message: "Category deleted. Its products are now uncategorised." };
}
