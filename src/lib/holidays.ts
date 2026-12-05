// US holidays for the calendar: the federal holidays plus a few everyday
// ones (Valentine's Day, Easter, Mother's and Father's Day, Halloween...).
// Worked out from the date rules, so nothing is looked up online. To add or
// drop one, edit RULES below.

import { addDays, nthWeekdayOfMonth } from "./dates";

export type Holiday = { date: string; name: string };

const pad = (n: number) => String(n).padStart(2, "0");
const fixed = (month: number, day: number) => (year: number) => `${year}-${pad(month)}-${pad(day)}`;
/** e.g. nth(4, 4, 11) = the fourth Thursday of November. week -1 = the last. */
const nth = (week: number, day: number, month: number) => (year: number) =>
  nthWeekdayOfMonth(`${year}-${pad(month)}-01`, week, day);

/** Easter Sunday (the Western church's date), by the usual Gregorian formula. */
function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

const RULES: { name: string; on: (year: number) => string }[] = [
  { name: "New Year's Day", on: fixed(1, 1) },
  { name: "Martin Luther King Jr. Day", on: nth(3, 1, 1) },
  { name: "Valentine's Day", on: fixed(2, 14) },
  { name: "Presidents' Day", on: nth(3, 1, 2) },
  { name: "St. Patrick's Day", on: fixed(3, 17) },
  { name: "Easter", on: easter },
  { name: "Mother's Day", on: nth(2, 0, 5) },
  { name: "Memorial Day", on: nth(-1, 1, 5) },
  { name: "Father's Day", on: nth(3, 0, 6) },
  { name: "Juneteenth", on: fixed(6, 19) },
  { name: "Independence Day", on: fixed(7, 4) },
  { name: "Labor Day", on: nth(1, 1, 9) },
  { name: "Indigenous Peoples' Day", on: nth(2, 1, 10) },
  { name: "Halloween", on: fixed(10, 31) },
  { name: "Veterans Day", on: fixed(11, 11) },
  { name: "Thanksgiving", on: nth(4, 4, 11) },
  { name: "Day after Thanksgiving", on: (year) => addDays(nth(4, 4, 11)(year), 1) },
  { name: "Christmas Eve", on: fixed(12, 24) },
  { name: "Christmas Day", on: fixed(12, 25) },
  { name: "New Year's Eve", on: fixed(12, 31) },
];

/** Every holiday from `from` to `to` (inclusive), in date order. */
export function holidaysBetween(from: string, to: string): Holiday[] {
  const out: Holiday[] = [];
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
    for (const rule of RULES) {
      const date = rule.on(year);
      if (date >= from && date <= to) out.push({ date, name: rule.name });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
