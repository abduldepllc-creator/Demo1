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

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium" }).format(new Date(iso));
}

/**
 * Billing dates (subscription period start/end) are calendar days stored as
 * end-of-day UTC. Show them in UTC so "Dec 31" never displays as "Jan 1" on
 * a server or browser that is ahead of UTC (e.g. Asia/Karachi, UTC+5).
 */
export function formatBillingDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(iso),
  );
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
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
