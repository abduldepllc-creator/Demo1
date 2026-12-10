import { formatParts, TIME_ZONE, zonedParts } from "./dates";

// Number grouping like 1,234,567.50 (as used in Pakistan for prices).
const LOCALE = "en-US";

/** The one currency the whole platform uses: Pakistani rupees. */
export const CURRENCY = "PKR";
export const CURRENCY_SYMBOL = "Rs";
export const CURRENCY_NAME = "Pakistani rupee";

const AMOUNT = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * 1234.5 → "Rs 1,234.50", -1 → "-Rs 1.00".
 * Built by hand (not Intl's currency style) so the server and every browser
 * print exactly the same text, whatever their locale data.
 */
export function formatMoney(amount: number): string {
  const text = AMOUNT.format(Math.abs(amount));
  return amount < 0 && text !== "0.00"
    ? `-${CURRENCY_SYMBOL} ${text}`
    : `${CURRENCY_SYMBOL} ${text}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(LOCALE).format(value);
}

/** "11 Dec 2026", in Pakistan time. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return formatParts(zonedParts(new Date(iso), TIME_ZONE), false);
}

/**
 * Billing dates (subscription period start/end) are calendar days stored as
 * end-of-day UTC. Show them in UTC so "Dec 31" never displays as "Jan 1" on
 * a server or browser that is ahead of UTC (e.g. Asia/Karachi, UTC+5).
 */
export function formatBillingDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return formatParts(zonedParts(new Date(iso), "UTC"), false);
}

/** "11 Dec 2026, 2:15 PM", in Pakistan time. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return formatParts(zonedParts(new Date(iso), TIME_ZONE), true);
}

/** "2026-12-31T23:59:59Z" → "2026-12-31" for <input type="date">. */
export function toDateInputValue(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : "";
}

/** "shop.suspended" → "Shop suspended" */
export function humanizeAction(action: string): string {
  const text = action.replace(/[._]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
