// Repeating tasks (chores and self care): when is each one due?

import type { Cadence, Item } from "@/lib/types";
import { addDays, addMonths, dateInPT, describeMonthDay, nthWeekdayOfMonth, startOfMonth, startOfWeek } from "@/lib/dates";

export function lastDone(item: Item): string | undefined {
  const dates = item.doneDates ?? [];
  return dates.length ? [...dates].sort().at(-1) : undefined;
}

export function doneOn(item: Item, date: string): boolean {
  return (item.doneDates ?? []).includes(date);
}

/** How many times it was done in the Monday to Sunday week containing date. */
export function doneThisWeek(item: Item, date: string): number {
  const monday = startOfWeek(date);
  const sunday = addDays(monday, 6);
  return (item.doneDates ?? []).filter((d) => d >= monday && d <= sunday).length;
}

/**
 * The next date a repeating task is due. A due date on it ("Next due") wins:
 * it's cleared when the task is ticked off, and after that the schedule
 * counts from the last time it was done. Never done means due now.
 */
export function nextDue(item: Item, today: string): string {
  if (item.dueDate) return item.dueDate;
  const c = item.cadence;
  const last = lastDone(item);
  if (c?.kind === "monthDay") {
    // The first set day after the last time it was done (a week's grace, so
    // doing it a few days early counts), or since it was added.
    return monthDayOnOrAfter(c, last ? addDays(last, 7) : dateInPT(new Date(item.createdAt)));
  }
  if (!c || c.kind !== "every" || !last) return today;
  if (c.unit === "month") return addMonths(last, c.count);
  return addDays(last, c.count * (c.unit === "week" ? 7 : 1));
}

/** The first "last Sunday" (or similar) on or after a date. */
export function monthDayOnOrAfter(md: { week: number; day: number }, date: string): string {
  const here = nthWeekdayOfMonth(date, md.week, md.day);
  return here >= date ? here : nthWeekdayOfMonth(addMonths(startOfMonth(date), 1), md.week, md.day);
}

/** Should this show up on today's list? Stays on the list once ticked today. */
export function isDueToday(item: Item, today: string): boolean {
  const c = item.cadence;
  if (!c) return false;
  if (doneOn(item, today)) return true;
  if (item.dueDate) return item.dueDate <= today; // scheduled: quiet until then
  if (c.kind === "perWeek") return doneThisWeek(item, today) < c.times;
  return nextDue(item, today) <= today;
}

// ---------------------------------------------------------------- subtasks of repeating tasks
//
// A chore's subtasks are ticked per round: a tick counts if it happened in
// the chore's current round, so they start fresh each time it comes due.

/** The first day of the current round for a repeating task. */
export function roundStart(parent: Item, today: string): string {
  const c = parent.cadence;
  const last = lastDone(parent);
  if (!c || !last) return "0000-00-00"; // never done: any tick counts
  if (c.kind === "perWeek") return today; // several times a week: fresh each day
  // Due again and not yet done: the round began when it fell due.
  if (isDueToday(parent, today) && !doneOn(parent, today)) return nextDue(parent, today);
  // Done recently: the round is the one that finished on its last done date.
  return last;
}

/** Is this subtask ticked? For a repeating parent, only ticks in the current round count. */
export function isSubtaskDone(sub: Item, parent: Item, today: string): boolean {
  if (!parent.cadence) return sub.status === "done";
  const start = roundStart(parent, today);
  return (sub.doneDates ?? []).some((d) => d >= start && d <= today);
}

/** "Every 2 weeks", "4x a week", "Every other day" */
export function describeCadence(c: Cadence): string {
  if (c.kind === "perWeek") return `${c.times}x a week`;
  if (c.kind === "monthDay") return `${capitalize(describeMonthDay(c))} of every month`;
  if (c.count === 1) return `Every ${c.unit}`;
  if (c.count === 2 && c.unit === "day") return "Every other day";
  return `Every ${c.count} ${c.unit}s`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
