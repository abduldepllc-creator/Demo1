/**
 * Calendar days in the platform's time zone: Pakistan (Asia/Karachi, UTC+5).
 *
 * "Today", "yesterday", report ranges and the per-day chart all follow the
 * Pakistani calendar, whatever time zone the server or the browser runs in
 * (hosting is often UTC). Day keys are plain "YYYY-MM-DD" strings.
 *
 * Only numeric date parts come from Intl; names (months, weekdays, AM/PM) are
 * our own, so the server and every browser produce exactly the same text.
 */
export const TIME_ZONE = "Asia/Karachi";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type DateParts = {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number; // 0–23
  minute: number;
};

const partFormatters = new Map<string, Intl.DateTimeFormat>();
function partFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = partFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
    partFormatters.set(timeZone, f);
  }
  return f;
}

/** Year, month, day, hour and minute of an instant, as seen in `timeZone`. */
export function zonedParts(date: Date, timeZone: string = TIME_ZONE): DateParts {
  const p: Record<string, number> = {};
  for (const { type, value } of partFormatter(timeZone).formatToParts(date)) {
    if (type !== "literal") p[type] = Number(value);
  }
  return { year: p.year, month: p.month, day: p.day, hour: p.hour % 24, minute: p.minute };
}

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Pakistani calendar day of an instant: "YYYY-MM-DD". */
export function dayKey(date: Date): string {
  const p = zonedParts(date);
  return keyOf(p.year, p.month, p.day);
}

/** True for a real calendar day written as "YYYY-MM-DD" (rejects 2026-02-30). */
export function isDayKey(key: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return false;
  const [y, m, d] = match.slice(1).map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** "2026-12-31" + 1 → "2027-01-01". */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return keyOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Whole days from one key to another (to − from). */
export function daysBetween(fromKey: string, toKey: string): number {
  const ms = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(toKey) - ms(fromKey)) / 864e5);
}

/** Offset of TIME_ZONE from UTC at an instant, in ms (e.g. +5 h for Pakistan). */
function offsetMs(t: number): number {
  const p = zonedParts(new Date(t));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 60000) * 60000;
}

/** The instant a Pakistani calendar day starts (00:00 in Karachi). */
export function startOfDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  const midnightUtc = Date.UTC(y, m - 1, d);
  let t = midnightUtc - offsetMs(midnightUtc);
  // Re-check at the result, in case the offset differs there (daylight saving).
  const corrected = midnightUtc - offsetMs(t);
  if (corrected !== t) t = corrected;
  return new Date(t);
}

/** The last millisecond of a Pakistani calendar day (23:59:59.999 in Karachi). */
export function endOfDayKey(key: string): Date {
  return new Date(startOfDayKey(addDays(key, 1)).getTime() - 1);
}

/** "2026-12-09" → "9 Dec 2026"; with weekday → "Wed, 9 Dec"; short → "9 Dec". */
export function formatDayKey(key: string, style: "full" | "weekday" | "short" = "full"): string {
  const [y, m, d] = key.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  if (style === "weekday") return `${weekday}, ${d} ${MONTHS[m - 1]}`;
  if (style === "short") return `${d} ${MONTHS[m - 1]}`;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Weekday of a day key: "Wed". */
export function weekdayOf(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "9 Dec 2026", or "9 Dec 2026, 2:15 PM" with the time. */
export function formatParts(p: DateParts, withTime: boolean): string {
  const date = `${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
  if (!withTime) return date;
  const hour12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${date}, ${hour12}:${pad(p.minute)} ${p.hour < 12 ? "AM" : "PM"}`;
}
