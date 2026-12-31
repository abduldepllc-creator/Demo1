"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveSettings } from "@/actions/admin";
import type { SettingsRow } from "@/types/admin";
import { Fields, type Field, type Values } from "./fields";
import { Panel } from "./ui";

const groups: { title: string; fields: Field[] }[] = [
  {
    title: "Delivery",
    fields: [
      { name: "shipping_fee", label: "Delivery fee", type: "number", prefix: "Rs.", half: true },
      {
        name: "free_shipping_threshold",
        label: "Free delivery from",
        type: "number",
        prefix: "Rs.",
        half: true,
        optional: true,
        hint: "Empty means delivery is never free.",
      },
      { name: "delivery_days_min", label: "Arrives after (working days)", type: "number", half: true },
      { name: "delivery_days_max", label: "At the latest after", type: "number", half: true },
    ],
  },
  {
    title: "Ways to pay",
    fields: [
      {
        name: "cod_enabled",
        label: "Cash on delivery",
        type: "toggle",
      },
      {
        name: "bank_details",
        label: "Bank account",
        type: "textarea",
        optional: true,
        hint: "Bank, account name and IBAN. Customers see exactly this text. Empty switches bank transfer off.",
      },
      {
        name: "easypaisa_details",
        label: "Easypaisa",
        type: "textarea",
        optional: true,
        hint: "Account name and number. Empty switches it off.",
      },
      {
        name: "jazzcash_details",
        label: "JazzCash",
        type: "textarea",
        optional: true,
        hint: "Account name and number. Empty switches it off.",
      },
    ],
  },
  {
    title: "Sale countdown",
    fields: [
      {
        name: "sale_ends_at",
        label: "The sale ends",
        type: "datetime",
        optional: true,
        hint: "Pakistan time. The home page counts down to it. Prices do not change by themselves.",
      },
    ],
  },
  {
    title: "Contact details",
    fields: [
      { name: "phone", label: "Phone", half: true, optional: true },
      {
        name: "whatsapp",
        label: "WhatsApp",
        half: true,
        optional: true,
        hint: "Switches on “Order on WhatsApp” everywhere in the shop. Orders are sent to this number.",
      },
      { name: "email", label: "Email", optional: true },
      { name: "address", label: "Shop address", type: "textarea", optional: true },
    ],
  },
  {
    title: "Top bar",
    fields: [
      {
        name: "announcements",
        label: "Messages",
        type: "textarea",
        optional: true,
        hint: "One message per line. They move across the top of the website.",
      },
    ],
  },
  {
    title: "Social media",
    fields: [
      { name: "facebook_url", label: "Facebook link", optional: true },
      { name: "instagram_url", label: "Instagram link", optional: true },
      { name: "tiktok_url", label: "TikTok link", optional: true },
    ],
  },
  {
    title: "Stock warning",
    fields: [
      {
        name: "low_stock_threshold",
        label: "Warn me when this many pieces or fewer are left",
        type: "number",
        half: true,
      },
    ],
  },
];

export function SettingsForm({ settings }: { settings: SettingsRow }) {
  const [values, setValues] = useState<Values>({
    ...(settings as Omit<SettingsRow, "announcements">),
    announcements: settings.announcements.join("\n"),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      try {
        const announcements = String(values.announcements)
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        const result = await saveSettings({ ...values, announcements });
        setErrors(result.ok ? {} : (result.fields ?? {}));
        if (result.ok) toast.success("Settings saved. The website is up to date.");
        else toast.error(result.message);
      } catch {
        toast.error("No connection to the server. Check your internet and try again.");
      }
    });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {groups.map((group) => (
          <Panel key={group.title} title={group.title}>
            <div className="p-5 pt-2">
              <Fields
                fields={group.fields}
                values={values}
                errors={errors}
                onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
              />
            </div>
          </Panel>
        ))}
      </div>
      <div className="sticky bottom-0 z-20 -mx-4 mt-6 flex justify-end border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <button type="submit" disabled={pending} className="btn btn-primary min-w-40">
          {pending ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}
