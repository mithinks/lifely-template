// Date helpers. Everything is pinned to your time zone (TIME_ZONE in
// src/config/lifely.ts), so "today" is your today wherever the server runs.
// Names ending in PT are from when this was Pacific only; they use TIME_ZONE.
// Plain dates are "YYYY-MM-DD" strings, which sort correctly as text.

import { TIME_ZONE } from "../config/lifely";
export { TIME_ZONE };

/** Today's date in your time zone. */
export function todayPT(now: Date = new Date()): string {
  return dateInPT(now);
}

/** Any moment as a "YYYY-MM-DD" in your time zone. */
export function dateInPT(moment: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(moment);
}

/** A date (in your time zone) and "HH:MM" time as an ISO string with the right offset. */
export function zonedISO(date: string, time: string): string {
  const probe = new Date(`${date}T${time}:00Z`);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(probe)
    .find((p) => p.type === "timeZoneName")
    ?.value.replace("GMT", "");
  return `${date}T${time}:00${offset || "-08:00"}`;
}

/** The "HH:MM" (24 hour) of an ISO date-time. */
export function timeInPT(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

function utcNoon(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

export function addDays(date: string, days: number): string {
  const d = utcNoon(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Add months, landing on the last day of the month if needed (Jan 31 + 1 = Feb 28). */
export function addMonths(date: string, months: number): string {
  const d = utcNoon(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d.toISOString().slice(0, 10);
}

/** Days from a to b (b minus a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((utcNoon(b).getTime() - utcNoon(a).getTime()) / 86_400_000);
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekday(date: string): number {
  return utcNoon(date).getUTCDay();
}

/** The Monday that starts this date's week. */
export function startOfWeek(date: string): string {
  return addDays(date, -((weekday(date) + 6) % 7));
}

/** The first day of this date's month. */
export function startOfMonth(date: string): string {
  return `${date.slice(0, 8)}01`;
}

/**
 * A set weekday in the month containing `date`: week 1 to 4 (first to
 * fourth), or -1 for the last. day is 0 = Sunday ... 6 = Saturday.
 */
export function nthWeekdayOfMonth(date: string, week: number, day: number): string {
  if (week === -1) {
    const lastDay = addDays(startOfMonth(addMonths(startOfMonth(date), 1)), -1);
    return addDays(lastDay, -((weekday(lastDay) - day + 7) % 7));
  }
  const first = startOfMonth(date);
  return addDays(first, ((day - weekday(first) + 7) % 7) + (week - 1) * 7);
}

const ORDINALS: Record<number, string> = { 1: "first", 2: "second", 3: "third", 4: "fourth", [-1]: "last" };
export const DAY_NAMES_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "last Sunday", "first Monday" */
export function describeMonthDay(md: { week: number; day: number }): string {
  return `${ORDINALS[md.week]} ${DAY_NAMES_LONG[md.day]}`;
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function fmt(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(utcNoon(date));
}

/** "Friday, November 20" */
export const formatLongDate = (date: string) => fmt(date, { weekday: "long", month: "long", day: "numeric" });
/** "Nov 20" */
export const formatShortDate = (date: string) => fmt(date, { month: "short", day: "numeric" });
/** "Fri" */
export const formatWeekday = (date: string) => fmt(date, { weekday: "short" });
/** "November 2026" */
export const formatMonth = (date: string) => fmt(date, { month: "long", year: "numeric" });

/** "today", "tomorrow", "in 3 days", "yesterday", "3 days ago" */
export function relativeDays(from: string, to: string): string {
  const n = daysBetween(from, to);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}
