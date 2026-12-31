"use client";

import { ExternalLink, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteProduct, saveProduct } from "@/actions/admin";
import { ADMIN_PATH } from "@/config/admin";
import { slugify } from "@/lib/admin-utils";
import { formatPrice } from "@/lib/utils";
import type { AdminProduct } from "@/types/admin";
import { confirmDelete } from "./confirm";
import { Fields, type Field, type Values } from "./fields";
import { PhotoEditor, type Photo } from "./photo-editor";
import { Panel } from "./ui";
import { useAction } from "./use-action";
import { newVariant, VariantEditor, type Variant } from "./variant-editor";

type Props = { product: AdminProduct | null; categories: { value: string; label: string }[] };

/** Next.js keeps this page alive after leaving it. The key starts it fresh next time. */
export function ProductEditor(props: Props) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((n) => n + 1), []);
  return <Editor key={visit} {...props} />;
}

function Margin({ price, cost }: { price: number | null; cost: number | null }) {
  if (!price || cost === null) return null;
  const profit = price - cost;
  return (
    <p
      className={`mt-4 rounded-lg px-4 py-3 font-medium ${profit > 0 ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}
    >
      {profit > 0
        ? `You earn ${formatPrice(profit)} on each piece, ${Math.round((profit / price) * 100)}% of the price.`
        : profit === 0
          ? "You earn nothing at this price."
          : `You lose ${formatPrice(-profit)} on each piece.`}
    </p>
  );
}

function Editor({ product, categories }: Props) {
  const router = useRouter();
  const { pending: deleting, run } = useAction();
  const [saving, startSaving] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const [values, setValues] = useState<Values>({
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    category_id: product?.category_id ?? "",
    short_description: product?.short_description ?? "",
    description: product?.description ?? "",
    price: product?.price ?? null,
    compare_at_price: product?.compare_at_price ?? null,
    cost: product?.cost ?? null,
    keywords: product?.keywords ?? "",
    is_active: product?.is_active ?? true,
    is_featured: product?.is_featured ?? false,
  });
  const [photos, setPhotos] = useState<Photo[]>(
    () => product?.images.map((image) => ({ url: image.url, alt: image.alt ?? "" })) ?? [],
  );
  const [variants, setVariants] = useState<Variant[]>(
    () =>
      product?.variants.map((v) => ({ ...v, key: v.id, sku: v.sku ?? "", stock_was: v.stock })) ?? [
        newVariant(),
      ],
  );
  const [specs, setSpecs] = useState<[string, string][]>(() => Object.entries(product?.specs ?? {}));

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function change(name: string, value: Values[string]) {
    setDirty(true);
    setMessage("");
    setErrors((current) => ({ ...current, [name]: "" }));
    setValues((current) => {
      const next = { ...current, [name]: value };
      // A new product gets its web address from its name, until someone edits it.
      if (name === "name" && !product && current.slug === slugify(String(current.name))) {
        next.slug = slugify(String(value));
      }
      return next;
    });
  }

  function save() {
    startSaving(async () => {
      try {
        const result = await saveProduct(product?.id ?? null, {
          ...values,
          images: photos,
          specs: Object.fromEntries(specs.map(([k, v]) => [k.trim(), v.trim()]).filter(([k, v]) => k && v)),
          variants: variants.map(({ id, sku, options, price, cost, stock, stock_was }) => ({
            id,
            sku,
            options,
            price,
            cost,
            stock,
            stock_was,
          })),
        });
        if (result.ok) {
          setDirty(false);
          toast.success(
            product ? "Changes saved. The website is up to date." : "Product added to the website.",
          );
          router.push(`${ADMIN_PATH}/products`);
        } else {
          setErrors(result.fields ?? {});
          setMessage(result.message);
        }
      } catch {
        setMessage("No connection to the server. Check your internet and try again.");
      }
    });
  }

  const group = (fields: Field[]) => (
    <Fields fields={fields} values={values} errors={errors} onChange={change} />
  );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Panel title="About the product">
            <div className="p-5 pt-2">
              {group([
                { name: "name", label: "Name" },
                {
                  name: "short_description",
                  label: "Short description",
                  optional: true,
                  hint: "One or two lines under the name.",
                },
                { name: "description", label: "Full description", type: "textarea", optional: true },
              ])}
            </div>
          </Panel>
          <Panel title="Photos">
            <PhotoEditor
              photos={photos}
              onChange={(update) => {
                setDirty(true);
                setPhotos(update);
              }}
            />
          </Panel>
          <Panel title="Options and stock">
            <VariantEditor
              variants={variants}
              onChange={(next) => {
                setDirty(true);
                setVariants(next);
              }}
            />
            {errors.variants && <p className="px-5 pb-5 text-danger">{errors.variants}</p>}
          </Panel>
          <Panel title="Details">
            <div className="space-y-2 p-5 pt-2">
              <p className="text-muted">Shown as a small table, for example Material: Cotton.</p>
              {specs.map(([key, value], index) => {
                const set = (row: [string, string]) => {
                  setDirty(true);
                  setSpecs(specs.map((s, i) => (i === index ? row : s)));
                };
                return (
                  <div key={index} className="flex gap-2">
                    <input
                      aria-label={`Detail ${index + 1} name`}
                      placeholder="Material"
                      maxLength={60}
                      value={key}
                      onChange={(event) => set([event.target.value, value])}
                      className="field flex-1"
                    />
                    <input
                      aria-label={`Detail ${index + 1} value`}
                      placeholder="Cotton"
                      maxLength={300}
                      value={value}
                      onChange={(event) => set([key, event.target.value])}
                      className="field flex-2"
                    />
                    <button
                      type="button"
                      aria-label={`Remove detail ${index + 1}`}
                      onClick={() => {
                        setDirty(true);
                        setSpecs(specs.filter((_, i) => i !== index));
                      }}
                      className="icon-btn text-danger"
                    >
                      <X aria-hidden className="size-4" />
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => setSpecs([...specs, ["", ""]])}
                className="btn btn-outline mt-2"
              >
                <Plus aria-hidden className="size-4" />
                Add detail
              </button>
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel title="Price">
            <div className="p-5 pt-2">
              {group([
                { name: "price", label: "Price", type: "number", prefix: "Rs." },
                {
                  name: "compare_at_price",
                  label: "Old price",
                  type: "number",
                  prefix: "Rs.",
                  optional: true,
                  hint: "Fill this in to show the product as a sale.",
                },
                {
                  name: "cost",
                  label: "Cost price",
                  type: "number",
                  prefix: "Rs.",
                  optional: true,
                  hint: "What you pay for one piece. Customers never see it. It fills the profit report.",
                },
              ])}
              <Margin price={values.price as number | null} cost={values.cost as number | null} />
            </div>
          </Panel>
          <Panel title="Where it appears">
            <div className="p-5 pt-2">
              {group([
                {
                  name: "category_id",
                  label: "Category",
                  type: "select",
                  options: [{ value: "", label: "Choose a category" }, ...categories],
                },
                { name: "is_active", label: "Visible on the website", type: "toggle" },
                { name: "is_featured", label: "Show on the home page", type: "toggle" },
              ])}
            </div>
          </Panel>
          <Panel title="Search">
            <div className="p-5 pt-2">
              {group([
                {
                  name: "slug",
                  label: "Web address",
                  hint: `The end of the link: /product/${values.slug || "cotton-kurta"}`,
                },
                {
                  name: "keywords",
                  label: "Extra search words",
                  optional: true,
                  hint: "Other names customers may type, like joota or chappal.",
                },
              ])}
            </div>
          </Panel>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 mt-6 flex flex-wrap items-center gap-2 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {product && (
          <>
            <button
              type="button"
              disabled={deleting}
              onClick={async () => {
                const note =
                  "Its reviews are deleted too. Old orders keep the name and price. To only take it off the website, hide it instead.";
                if (await confirmDelete(product.name, note)) {
                  run(
                    () => deleteProduct(product.id),
                    `${product.name} deleted`,
                    () => router.push(`${ADMIN_PATH}/products`),
                  );
                }
              }}
              className="btn btn-outline px-3 text-danger sm:px-5"
            >
              <Trash2 aria-hidden className="size-4" />
              Delete
            </button>
            {product.is_active && (
              <a href={`/product/${product.slug}`} target="_blank" className="btn btn-outline px-3 sm:px-5">
                <ExternalLink aria-hidden className="size-4" />
                View
              </a>
            )}
          </>
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          {message && (
            <p role="alert" className="font-medium text-danger">
              {message}
            </p>
          )}
          <button type="submit" disabled={saving} className="btn btn-primary min-w-36">
            {saving ? "Saving…" : product ? "Save changes" : "Add product"}
          </button>
        </div>
      </div>
    </form>
  );
}
