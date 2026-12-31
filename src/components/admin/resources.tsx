"use client";

import { PopupCard } from "@/components/popups/popup-card";
import { formatPrice } from "@/lib/utils";
import { liveState, slugify } from "@/lib/admin-utils";
import type { Popup, Theme } from "@/types";
import type { BannerRow, CategoryRow, CouponRow, PopupRow } from "@/types/admin";
import type { Field, Values } from "./fields";
import { ResourceManager } from "./resource-manager";
import { LivePill, Thumb } from "./ui";

/** The four lists built on ResourceManager. */

const text = (value: Values[string]) => (value === "" || value === null ? null : String(value));

const themes = [
  { value: "navy", label: "Navy" },
  { value: "orange", label: "Orange" },
  { value: "light", label: "White" },
];
const order: Field = {
  name: "sort_order",
  label: "Place in the list",
  type: "number",
  half: true,
  hint: "Lower numbers come first.",
};
const active: Field = { name: "is_active", label: "Show on the website", type: "toggle" };
const schedule: Field[] = [
  { name: "starts_at", label: "Starts", type: "datetime", half: true, optional: true, hint: "Pakistan time" },
  { name: "ends_at", label: "Ends", type: "datetime", half: true, optional: true, hint: "Pakistan time" },
];
const button: Field[] = [
  { name: "cta_label", label: "Button text", half: true, optional: true },
  {
    name: "cta_href",
    label: "Button link",
    half: true,
    optional: true,
    hint: "Like /products?sale=1 or /category/fashion",
  },
];

export function CategoryManager({
  rows,
  parents,
}: {
  rows: CategoryRow[];
  parents: { value: string; label: string }[];
}) {
  const path = (id: string) => parents.find((p) => p.value === id)?.label ?? "";
  return (
    <ResourceManager
      table="categories"
      noun="category"
      rows={rows}
      nameOf={(row) => row.name}
      empty="No categories yet. Add the first one."
      columns={[
        {
          label: "Category",
          render: (row) => (
            <span className="flex items-center gap-3">
              <Thumb src={row.image_url} />
              <span>
                <span className="block font-semibold">{row.name}</span>
                <span className="text-sm text-muted">/category/{row.slug}</span>
              </span>
            </span>
          ),
        },
        { label: "Inside", render: (row) => (row.parent_id ? path(row.parent_id) : "Main category") },
        { label: "Products", render: (row) => row.product_count },
        { label: "Place", render: (row) => row.sort_order },
      ]}
      defaults={{
        name: "",
        slug: "",
        parent_id: null,
        description: "",
        image_url: null,
        sort_order: rows.length + 1,
        is_active: true,
      }}
      fields={[
        { name: "name", label: "Name" },
        { name: "slug", label: "Web address", hint: "The end of the link, like home-kitchen" },
        {
          name: "parent_id",
          label: "Inside",
          type: "select",
          options: [{ value: "", label: "Nothing, it is a main category" }, ...parents],
        },
        { name: "description", label: "Description", type: "textarea", optional: true },
        { name: "image_url", label: "Image", type: "image" },
        order,
        active,
      ]}
      onEdit={(values, name, isNew) =>
        name === "name" && isNew ? { ...values, slug: slugify(String(values.name)) } : values
      }
    />
  );
}

export function CouponManager({ rows, now }: { rows: CouponRow[]; now: number }) {
  return (
    <ResourceManager
      table="coupons"
      noun="coupon"
      rows={rows}
      nameOf={(row) => row.code}
      empty="No coupons yet."
      deleteNote="Customers can no longer use this code. Old orders keep their discount."
      columns={[
        {
          label: "Code",
          render: (row) => <span className="font-display text-lg font-semibold">{row.code}</span>,
        },
        {
          label: "Discount",
          render: (row) =>
            row.type === "percent"
              ? `${row.value}%${row.max_discount ? `, up to ${formatPrice(row.max_discount)}` : ""}`
              : formatPrice(row.value),
        },
        {
          label: "Order from",
          render: (row) => (row.min_subtotal ? formatPrice(row.min_subtotal) : "Any amount"),
        },
        {
          label: "Used",
          render: (row) => `${row.used_count}${row.usage_limit ? ` of ${row.usage_limit}` : ""}`,
        },
        { label: "Status", render: (row) => <LivePill state={liveState(row, now)} /> },
      ]}
      defaults={{
        code: "",
        type: "percent",
        value: 10,
        min_subtotal: 0,
        max_discount: null,
        usage_limit: null,
        starts_at: null,
        ends_at: null,
        is_active: true,
      }}
      onEdit={(values, name) =>
        name === "code" ? { ...values, code: String(values.code).toUpperCase() } : values
      }
      fields={[
        { name: "code", label: "Code", hint: "What customers type at checkout, like EID20" },
        {
          name: "type",
          label: "Kind",
          type: "select",
          half: true,
          options: [
            { value: "percent", label: "Percent off" },
            { value: "fixed", label: "Rupees off" },
          ],
        },
        { name: "value", label: "Discount", type: "number", half: true },
        { name: "min_subtotal", label: "Order must be at least", type: "number", prefix: "Rs.", half: true },
        {
          name: "max_discount",
          label: "Discount at most",
          type: "number",
          prefix: "Rs.",
          half: true,
          optional: true,
          show: (v) => v.type === "percent",
        },
        {
          name: "usage_limit",
          label: "How many times in total",
          type: "number",
          optional: true,
          hint: "Empty means no limit.",
        },
        ...schedule,
        { ...active, label: "Customers can use it" },
      ]}
    />
  );
}

const previewTheme: Record<Theme, string> = {
  navy: "bg-navy-900 text-white",
  orange: "bg-linear-to-br from-gold-400 to-orange-500 text-navy-950",
  light: "border border-line bg-white text-ink",
};

function BannerPreview({ values }: { values: Values }) {
  const theme = values.theme as Theme;
  const image = text(values.image_url);
  return (
    <div
      className={`relative isolate grid min-h-60 grid-cols-2 items-center overflow-hidden rounded-xl ${previewTheme[theme]}`}
    >
      <div
        className={`${theme === "orange" ? "k-arm-navy" : "k-arm"} absolute inset-y-0 right-0 -z-10 w-[56%]`}
      />
      <div className="p-5">
        <p className="font-display text-2xl leading-tight font-semibold break-words italic">
          {text(values.title) ?? "Your title"}
        </p>
        <p className="mt-2 text-sm opacity-85">{text(values.subtitle)}</p>
        {text(values.cta_label) && (
          <span className={`btn mt-4 ${theme === "navy" ? "btn-primary" : "btn-dark"}`}>
            {text(values.cta_label)}
          </span>
        )}
      </div>
      {image && <Thumb src={image} className="m-3 h-44 bg-transparent" />}
    </div>
  );
}

export function BannerManager({ rows }: { rows: BannerRow[] }) {
  return (
    <ResourceManager
      table="banners"
      noun="banner"
      rows={rows}
      nameOf={(row) => row.title}
      empty="No banners yet. The home page shows only its first slide."
      columns={[
        {
          label: "Banner",
          render: (row) => (
            <span className="flex items-center gap-3">
              <Thumb src={row.image_url} className="h-12 w-20" />
              <span className="font-semibold">{row.title}</span>
            </span>
          ),
        },
        { label: "Button", render: (row) => row.cta_label ?? "None" },
        { label: "Colour", render: (row) => themes.find((t) => t.value === row.theme)?.label },
        { label: "Place", render: (row) => row.sort_order },
      ]}
      defaults={{
        title: "",
        subtitle: "",
        image_url: null,
        cta_label: "",
        cta_href: "",
        theme: "navy",
        sort_order: rows.length + 1,
        is_active: true,
      }}
      fields={[
        { name: "title", label: "Title" },
        { name: "subtitle", label: "Text", type: "textarea", optional: true },
        { name: "image_url", label: "Image", type: "image" },
        ...button,
        { name: "theme", label: "Colour", type: "select", options: themes, half: true },
        order,
        active,
      ]}
      preview={(values) => <BannerPreview values={values} />}
    />
  );
}

const popupTypes = [
  { value: "promo", label: "Message with a button" },
  { value: "coupon", label: "Coupon code" },
  { value: "newsletter", label: "Email sign-up" },
];
const positions = [
  { value: "center", label: "Middle of the screen" },
  { value: "corner", label: "Corner" },
  { value: "bar", label: "Bar at the bottom" },
];
const triggers = [
  { value: "delay", label: "After some seconds" },
  { value: "scroll", label: "After scrolling down" },
  { value: "exit", label: "When the mouse leaves the page" },
];
const pages = [
  { value: "all", label: "Every page" },
  { value: "home", label: "Home page" },
  { value: "products", label: "Product and category pages" },
  { value: "cart", label: "Cart" },
];
const frequencies = [
  { value: "session", label: "Once per visit" },
  { value: "day", label: "Once a day" },
  { value: "once", label: "Only once" },
  { value: "always", label: "On every page view" },
];
const named = (list: { value: string; label: string }[], value: string) =>
  list.find((i) => i.value === value)?.label;

function PopupPreview({ values }: { values: Values }) {
  return (
    <div className="shadow-xl">
      <PopupCard
        onClose={() => {}}
        popup={{
          type: values.type as Popup["type"],
          title: text(values.title) ?? "Your title",
          body: text(values.body),
          imageUrl: text(values.image_url),
          couponCode: text(values.coupon_code) ?? "CODE",
          ctaLabel: text(values.cta_label),
          ctaHref: text(values.cta_href),
          position: values.position as Popup["position"],
          theme: values.theme as Theme,
        }}
      />
    </div>
  );
}

export function PopupManager({ rows, now, coupons }: { rows: PopupRow[]; now: number; coupons: string[] }) {
  return (
    <ResourceManager
      table="popups"
      noun="popup"
      rows={rows}
      nameOf={(row) => row.name}
      empty="No popups yet. Add one and customers see it within seconds."
      columns={[
        {
          label: "Popup",
          render: (row) => (
            <span className="flex items-center gap-3">
              <Thumb src={row.image_url} />
              <span>
                <span className="block font-semibold">{row.name}</span>
                <span className="text-sm text-muted">{named(popupTypes, row.type)}</span>
              </span>
            </span>
          ),
        },
        { label: "Where", render: (row) => named(pages, row.pages) },
        {
          label: "When",
          render: (row) =>
            row.trigger === "delay"
              ? `After ${row.trigger_value} s`
              : row.trigger === "scroll"
                ? `After scrolling ${row.trigger_value}%`
                : "On leaving",
        },
        { label: "How often", render: (row) => named(frequencies, row.frequency) },
        { label: "Status", render: (row) => <LivePill state={liveState(row, now)} /> },
      ]}
      defaults={{
        name: "",
        type: "promo",
        title: "",
        body: "",
        image_url: null,
        coupon_code: coupons[0] ?? "",
        cta_label: "Shop now",
        cta_href: "/products",
        position: "center",
        theme: "navy",
        trigger: "delay",
        trigger_value: 5,
        frequency: "session",
        pages: "all",
        starts_at: null,
        ends_at: null,
        sort_order: rows.length + 1,
        is_active: true,
      }}
      onEdit={(values, name) =>
        name === "trigger" ? { ...values, trigger_value: values.trigger === "scroll" ? 50 : 5 } : values
      }
      fields={[
        { name: "name", label: "Name", hint: "Only you see this." },
        { name: "type", label: "Kind", type: "select", options: popupTypes, half: true },
        {
          name: "coupon_code",
          label: "Coupon code",
          half: true,
          show: (v) => v.type === "coupon",
          hint: coupons.length
            ? `Existing codes: ${coupons.join(", ")}`
            : "Add this code in the Coupons tab too.",
        },
        { name: "title", label: "Title" },
        { name: "body", label: "Text", type: "textarea", optional: true },
        { name: "image_url", label: "Image", type: "image", show: (v) => v.position !== "bar" },
        ...button.map((field) => ({
          ...field,
          show: (v: Values) => v.type !== "newsletter" || field.name === "cta_label",
        })),
        { name: "position", label: "Position", type: "select", options: positions, half: true },
        { name: "theme", label: "Colour", type: "select", options: themes, half: true },
        { name: "trigger", label: "Appears", type: "select", options: triggers, half: true },
        {
          name: "trigger_value",
          label: "Seconds, or percent of the page",
          type: "number",
          half: true,
          show: (v) => v.trigger !== "exit",
        },
        { name: "pages", label: "Pages", type: "select", options: pages, half: true },
        { name: "frequency", label: "How often", type: "select", options: frequencies, half: true },
        ...schedule,
        { ...order, hint: "If several popups fit, the lowest number comes first." },
        active,
      ]}
      preview={(values) => <PopupPreview values={values} />}
    />
  );
}
