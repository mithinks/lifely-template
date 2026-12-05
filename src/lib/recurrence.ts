// Repeating appointments: a weekly call, a monthly book club, a yearly
// check-up. An appointment's `repeat` says how often it comes round, counted
// from its first date (`startsAt`), optionally until an end date.
//
// Only the series is stored. The dates it falls on are worked out here, in
// your time zone, so a 2pm call stays at 2pm across daylight saving changes.

import type { Item, Repeat } from "./types";
import { addDays, addMonths, dateInPT, daysBetween, describeMonthDay, formatShortDate, nthWeekdayOfMonth, startOfMonth, startOfWeek, timeInPT, zonedISO } from "./dates";

export const WEEKDAYS = [1, 2, 3, 4, 5];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** True for Monday to Friday, every week. */
export function isEveryWeekday(r: Repeat): boolean {
  return r.unit === "week" && r.every === 1 && [...new Set(r.days ?? [])].sort().join() === WEEKDAYS.join();
}

/** Days in Monday-first order, as short names: "Mon, Wed". */
export function dayNames(days: number[]): string {
  return [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_NAMES[d]).join(", ");
}

/** The date of the nth time it happens (0 = the first). */
function nth(start: string, r: Repeat, n: number): string {
  switch (r.unit) {
    case "day":
      return addDays(start, n * r.every);
    case "week":
      return addDays(start, n * r.every * 7);
    case "month":
      return addMonths(start, n * r.every);
    case "year":
      return addMonths(start, n * r.every * 12);
  }
}

/** Roughly how many repeats fit between two dates, to skip ahead quickly. */
function stepsBefore(start: string, r: Repeat, date: string): number {
  const days = daysBetween(start, date);
  const perStep = { day: 1, week: 7, month: 28, year: 365 }[r.unit] * r.every;
  return Math.max(0, Math.floor(days / perStep) - 1);
}

/** Every date the appointment falls on between `from` and `to` (inclusive). */
export function occurrenceDates(item: Item, from: string, to: string): string[] {
  if (!item.startsAt) return [];
  const start = dateInPT(new Date(item.startsAt));
  const r = item.repeat;
  if (!r) return start >= from && start <= to ? [start] : [];

  const last = r.until && r.until < to ? r.until : to;
  const dates: string[] = [];

  // Weekly on chosen days (e.g. every weekday, or Mon and Wed): walk the
  // weeks of the series, counted from the Monday of its first week.
  if (r.unit === "week" && r.days?.length) {
    const firstMonday = startOfWeek(start);
    const offsets = [...new Set(r.days)].map((d) => (d + 6) % 7).sort((a, b) => a - b); // Monday = 0
    const skipWeeks = Math.max(0, Math.floor(daysBetween(firstMonday, from) / 7 / r.every) - 1);
    for (let w = skipWeeks; dates.length < 1000; w++) {
      const monday = addDays(firstMonday, w * r.every * 7);
      if (monday > last) break;
      for (const offset of offsets) {
        const date = addDays(monday, offset);
        if (date >= start && date >= from && date <= last) dates.push(date);
      }
    }
    return dates;
  }

  // Monthly on a set weekday (e.g. the last Sunday): walk the months.
  if (r.unit === "month" && r.monthDay) {
    const firstMonth = startOfMonth(start);
    for (let n = stepsBefore(firstMonth, r, from); dates.length < 1000; n++) {
      const month = addMonths(firstMonth, n * r.every);
      if (month > last) break;
      const date = nthWeekdayOfMonth(month, r.monthDay.week, r.monthDay.day);
      if (date >= start && date >= from && date <= last) dates.push(date);
    }
    return dates;
  }

  for (let n = stepsBefore(start, r, from); dates.length < 1000; n++) {
    const date = nth(start, r, n);
    if (date > last) break;
    if (date >= from) dates.push(date);
  }
  return dates;
}

export function occursOn(item: Item, date: string): boolean {
  return occurrenceDates(item, date, date).length > 0;
}

/** The first date on or after `date` that it happens, if any. */
export function nextOccurrence(item: Item, date: string): string | undefined {
  return occurrenceDates(item, date, addDays(date, 800))[0];
}

/**
 * The appointment as it happens on one date: same times, moved to that day.
 * `series` keeps the original times so editing changes the whole series.
 */
export function atOccurrence<T extends Item>(item: T, date: string): T {
  if (!item.repeat || !item.startsAt) return item;
  const startTime = timeInPT(item.startsAt);
  const endTime = item.endsAt ? timeInPT(item.endsAt) : undefined;
  return {
    ...item,
    startsAt: zonedISO(date, startTime),
    endsAt: endTime ? zonedISO(date, endTime) : undefined,
    series: { startsAt: item.startsAt, endsAt: item.endsAt },
  };
}

/** "Every week", "Every weekday", "Every 2 weeks on Mon, Wed until Jun 1" */
export function describeRepeat(r: Repeat): string {
  let base = r.every === 1 ? `Every ${r.unit}` : `Every ${r.every} ${r.unit}s`;
  if (isEveryWeekday(r)) base = "Every weekday";
  else if (r.unit === "month" && r.monthDay) {
    const which = describeMonthDay(r.monthDay);
    base = `${which.charAt(0).toUpperCase()}${which.slice(1)} of every ${r.every === 1 ? "month" : `${r.every} months`}`;
  }
  else if (r.unit === "week" && r.days?.length) base += ` on ${dayNames(r.days)}`;
  return r.until ? `${base} until ${formatShortDate(r.until)}` : base;
}
