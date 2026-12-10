/**
 * Dates follow Pakistan time (Asia/Karachi, UTC+5) and print the same on any
 * server or browser. Run with TZ=UTC as well to prove the machine's time zone
 * does not matter: `TZ=UTC npm test`.
 */
import { describe, expect, it } from "vitest";
import {
  addDays,
  dayKey,
  daysBetween,
  endOfDayKey,
  formatDayKey,
  isDayKey,
  startOfDayKey,
  weekdayOf,
} from "@/lib/utils/dates";
import { formatBillingDate, formatDate, formatDateTime } from "@/lib/utils/format";

describe("Pakistani calendar days", () => {
  it("dayKey uses Karachi time, not the server's", () => {
    expect(dayKey(new Date("2026-12-10T18:59:59.999Z"))).toBe("2026-12-10"); // 11:59 PM PKT
    expect(dayKey(new Date("2026-12-10T19:00:00.000Z"))).toBe("2026-12-11"); // midnight PKT
  });

  it("a day starts at 00:00 and ends at 23:59:59.999 in Karachi", () => {
    expect(startOfDayKey("2026-12-11").toISOString()).toBe("2026-12-10T19:00:00.000Z");
    expect(endOfDayKey("2026-12-11").toISOString()).toBe("2026-12-11T18:59:59.999Z");
  });

  it("day arithmetic crosses months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(daysBetween("2026-12-01", "2026-12-31")).toBe(30);
  });

  it("isDayKey accepts only real calendar days", () => {
    expect(isDayKey("2026-12-11")).toBe(true);
    for (const bad of ["2026-02-30", "2026-13-01", "11-12-2026", "2026-1-1", "", "nonsense"]) {
      expect(isDayKey(bad)).toBe(false);
    }
  });
});

describe("Pakistani date format", () => {
  it("dates read like 11 Dec 2026", () => {
    expect(formatDate("2026-12-11T09:15:00Z")).toBe("11 Dec 2026");
    expect(formatDate(null)).toBe("—");
  });

  it("times are 12-hour Pakistan time with AM / PM", () => {
    expect(formatDateTime("2026-12-11T09:15:00Z")).toBe("11 Dec 2026, 2:15 PM");
    expect(formatDateTime("2026-12-10T19:05:00Z")).toBe("11 Dec 2026, 12:05 AM");
    expect(formatDateTime("2026-12-11T07:00:00Z")).toBe("11 Dec 2026, 12:00 PM");
  });

  it("billing dates keep their stored (UTC) calendar day", () => {
    expect(formatBillingDate("2026-12-31T23:59:59.000Z")).toBe("31 Dec 2026");
  });

  it("chart labels", () => {
    expect(formatDayKey("2026-12-09")).toBe("9 Dec 2026");
    expect(formatDayKey("2026-12-09", "weekday")).toBe("Wed, 9 Dec");
    expect(formatDayKey("2026-12-09", "short")).toBe("9 Dec");
    expect(weekdayOf("2026-12-09")).toBe("Wed");
  });
});
