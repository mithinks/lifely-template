// What shows up in the Today view (and the morning docket text). All the
// rules live in this file. They follow each category's kind (see
// src/config/lifely.ts), so they work for any set of categories.
//
//   Schedule:  every appointment today, from any section, in time order,
//              after any all-day or multi-day events covering today
//   To-do:     one list, ranked by urgency, of
//                - "tasks" items that are high priority or due in under a week
//                - shopping items due in under a week
//   Routines:  one list per "routines" category (chores, self care...):
//              repeating ones due today, one-offs high priority or due soon
//   Travel:    trips starting in under a week, or happening now
//
// Anything postponed (snoozedUntil after today) stays out of Today until then.

import type { Item, ItemWithSubtasks } from "@/lib/types";
import { addDays, dateInPT, daysBetween } from "@/lib/dates";
import { isDueToday } from "@/lib/cadence";
import { byUrgency } from "@/lib/rank";
import { atOccurrence, occursOn } from "@/lib/recurrence";
import { flightsOn } from "@/lib/flights";
import { SECTIONS } from "@/config/lifely";
import { isKind, kindOf } from "@/lib/sections";

export type TodayView = {
  date: string;
  schedule: ItemWithSubtasks[];
  todos: ItemWithSubtasks[];
  /** One list per "routines" category, in the order they're set up. */
  routines: { section: string; label: string; items: ItemWithSubtasks[] }[];
  travel: ItemWithSubtasks[];
};

/** A parent's subtasks in their saved order (then oldest first). */
export function subtasksOf(items: Item[], parentId: string): Item[] {
  return items
    .filter((i) => i.parentId === parentId)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt));
}

export function withSubtasks(items: Item[]): ItemWithSubtasks[] {
  return items.filter((i) => !i.parentId).map((parent) => ({ ...parent, subtasks: subtasksOf(items, parent.id) }));
}

/** Postponed past this date? */
export function isSnoozed(item: Item, date: string): boolean {
  return !!item.snoozedUntil && item.snoozedUntil > date;
}

const dueWithinAWeek = (i: Item, date: string) => i.dueDate !== undefined && daysBetween(date, i.dueDate) < 7;

/**
 * Should this show in Today?
 *   Repeating reminders: when they're due (and they stay, ticked, for the rest of the day).
 *   Tasks and routines: high priority, or due in under a week.
 *   Shopping: due in under a week.
 */
export function isDueSoon(i: Item, date: string): boolean {
  if (i.parentId || i.startsAt || i.startDate || isSnoozed(i, date)) return false;
  const kind = kindOf(i.section);
  if (kind !== "tasks" && kind !== "routines" && kind !== "shopping") return false;
  if (i.cadence) return isDueToday(i, date);
  if (i.status !== "open") return false;
  if (kind === "shopping") return dueWithinAWeek(i, date);
  return i.priority === "high" || dueWithinAWeek(i, date);
}

function startsOn(i: Item, date: string): boolean {
  if (!i.startsAt) return false;
  return i.repeat ? occursOn(i, date) : dateInPT(new Date(i.startsAt)) === date;
}

/** An all-day or multi-day event (not a trip) that covers this date. */
export function coversDate(i: Item, date: string): boolean {
  return !isKind(i.section, "trips") && !i.startsAt && !!i.startDate && i.startDate <= date && (i.endDate ?? i.startDate) >= date;
}

/** All-day events first, then appointments and flights on a date, each shown at that date's time, in time order. */
function appointmentsFor(items: ItemWithSubtasks[], date: string): ItemWithSubtasks[] {
  const timed = [
    ...items.filter((i) => startsOn(i, date)).map((i) => atOccurrence(i, date)),
    ...flightsOn(items, date),
  ].sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!));
  return [...items.filter((i) => coversDate(i, date)), ...timed];
}

function tripSoon(trip: Item, date: string, withinDays: number): boolean {
  if (!isKind(trip.section, "trips") || !trip.startDate) return false;
  return daysBetween(date, trip.startDate) < withinDays && (trip.endDate ?? trip.startDate) >= date;
}

export function buildToday(items: Item[], date: string): TodayView {
  const all = withSubtasks(items);
  const soon = all.filter((i) => isDueSoon(i, date));
  const ofKind = (...kinds: string[]) =>
    soon.filter((i) => kinds.includes(kindOf(i.section) ?? "")).sort(byUrgency(date));

  return {
    date,
    schedule: appointmentsFor(all, date),
    todos: ofKind("tasks", "shopping"),
    routines: SECTIONS.filter((s) => s.kind === "routines").map((s) => ({
      section: s.id,
      label: s.label,
      items: soon.filter((i) => i.section === s.id).sort(byUrgency(date)),
    })),
    travel: all.filter((t) => tripSoon(t, date, 7)),
  };
}

export type WeekView = {
  from: string;
  to: string;
  days: { date: string; appointments: Item[]; due: Item[] }[];
  trips: ItemWithSubtasks[];
};

/** The seven days starting tomorrow: appointments and due dates per day, plus trips. */
export function buildWeek(items: Item[], today: string): WeekView {
  const all = withSubtasks(items);
  const from = addDays(today, 1);
  const days = Array.from({ length: 7 }, (_, n) => {
    const date = addDays(from, n);
    return {
      date,
      appointments: appointmentsFor(all, date),
      due: all.filter((i) => i.status === "open" && i.dueDate === date).sort(byUrgency(today)),
    };
  });
  return { from, to: addDays(from, 6), days, trips: all.filter((t) => tripSoon(t, from, 7)) };
}
