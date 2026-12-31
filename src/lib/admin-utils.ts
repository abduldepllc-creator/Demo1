/** Small helpers for the admin panel, usable on the server and in the browser. */

const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDay = (iso: string) => day.format(new Date(iso));

export type RawParams = Record<string, string | string[] | undefined>;

export function param(raw: RawParams, name: string) {
  const value = raw[name];
  return (typeof value === "string" ? value.trim().slice(0, 100) : "") || undefined;
}

export function pageParam(raw: RawParams) {
  const page = Number(param(raw, "page"));
  return Number.isInteger(page) && page > 0 && page < 100_000 ? page : 1;
}

export const isUuid = (value: string | undefined) =>
  value !== undefined && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const currentTime = () => Date.now();

/** What customers see right now. */
export function liveState(
  row: { is_active: boolean; starts_at: string | null; ends_at: string | null },
  now: number,
) {
  if (!row.is_active) return { label: "Off", live: false };
  if (row.starts_at && Date.parse(row.starts_at) > now) {
    return { label: `Starts ${formatDateTime(row.starts_at)}`, live: false };
  }
  if (row.ends_at && Date.parse(row.ends_at) <= now) return { label: "Ended", live: false };
  return { label: "Live", live: true };
}

/** A number like 03001234567 as WhatsApp wants it. */
export const whatsappNumber = (phone: string) => phone.replace(/\D/g, "").replace(/^0(?=3)/, "92");
