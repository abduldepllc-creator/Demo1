"use client";

import { useSyncExternalStore } from "react";

const DAY = 86_400_000;
const format = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Karachi",
});

/** Couriers do not deliver on Sundays. */
function afterWorkingDays(days: number) {
  // Pakistan is five hours ahead, all year.
  let date = Date.now() + 5 * 3_600_000;
  for (let left = days; left > 0; ) {
    date += DAY;
    if (new Date(date).getUTCDay() !== 0) left--;
  }
  return format.format(new Date(date - 5 * 3_600_000));
}

const never = () => () => {};

/** "Arrives Tue 5 Jan to Fri 8 Jan". The dates are worked out in the browser,
 *  because the page itself is made ahead of time. */
export function DeliveryEstimate({ days: [min, max] }: { days: [number, number] }) {
  const dates = useSyncExternalStore(
    never,
    () => {
      const [first, last] = [afterWorkingDays(min), afterWorkingDays(max)];
      return first === last ? `Arrives around ${first}` : `Arrives ${first} to ${last}`;
    },
    () => `Arrives in ${min === max ? max : `${min} to ${max}`} working days`,
  );
  return <>{dates}</>;
}
