// Plain-text versions of Today and the week ahead, for Instinct's texts.

import type { Item, ItemWithSubtasks } from "@/lib/types";
import type { TodayView, WeekView } from "@/lib/today";
import { describeCadence, doneThisWeek, nextDue } from "@/lib/cadence";
import { formatLongDate, formatShortDate, formatTime, formatWeekday, relativeDays } from "@/lib/dates";
import { flightName, flightRoute, formatLocal } from "@/lib/flights";
import { PRIMARY_TASKS_ID, sectionLabel } from "@/lib/sections";

function todoLine(i: Item, today: string): string {
  const bits = [i.title];
  if (i.section !== PRIMARY_TASKS_ID) bits.push(`(${sectionLabel(i.section)})`);
  const due = i.cadence ? nextDue(i, today) : i.dueDate;
  if (due) bits.push(due < today ? "overdue" : `due ${relativeDays(today, due)}`);
  else if (i.priority === "high") bits.push("high priority");
  return bits.join(" ");
}

function routineLine(i: Item, today: string): string {
  if (!i.cadence) return todoLine(i, today); // a one-off chore or self care item
  return i.cadence.kind === "perWeek"
    ? `${i.title} (${doneThisWeek(i, today)} of ${i.cadence.times} this week)`
    : `${i.title} (${describeCadence(i.cadence!)})`;
}

function tripLine(t: ItemWithSubtasks, today: string): string {
  const left = t.subtasks.filter((s) => s.status === "open").map((s) => s.title);
  const when = t.startDate! <= today ? "is happening now" : `starts ${relativeDays(today, t.startDate!)}`;
  const flights = (t.flights ?? [])
    .filter((f) => f.departs.slice(0, 10) >= today)
    .map((f) => `${flightName(f)} ${flightRoute(f)} ${formatLocal(f.departs)}`);
  return [
    `${t.title} ${when}`,
    flights.length && `Flights: ${flights.join("; ")}`,
    left.length && `Still to do: ${left.join(", ")}`,
  ].filter(Boolean).join(". ");
}

/** "3:00 PM", or "All day" / "All day (until Dec 6)" for an all-day event. */
function when(i: Item): string {
  if (i.startsAt) return formatTime(i.startsAt);
  return i.endDate && i.endDate !== i.startDate ? `All day (until ${formatShortDate(i.endDate)})` : "All day";
}

const list = (lines: string[]) => lines.map((l) => `- ${l}`).join("\n");

export function todayText(view: TodayView): string {
  const d = view.date;
  const parts = [formatLongDate(d)];
  if (view.schedule.length) {
    parts.push(`Schedule:\n${list(view.schedule.map((i) => `${when(i)} ${i.title}${i.location ? `, ${i.location}` : ""}`))}`);
  }
  if (view.todos.length) parts.push(`To-do:\n${list(view.todos.map((i) => todoLine(i, d)))}`);
  for (const r of view.routines) {
    if (r.items.length) parts.push(`${r.label}:\n${list(r.items.map((i) => routineLine(i, d)))}`);
  }
  if (view.travel.length) parts.push(`Travel:\n${list(view.travel.map((t) => tripLine(t, d)))}`);
  if (parts.length === 1) parts.push("Nothing on the docket today.");
  return parts.join("\n\n");
}

export function weekText(week: WeekView, today: string): string {
  const parts = [`The week ahead: ${formatShortDate(week.from)} to ${formatShortDate(week.to)}`];
  for (const day of week.days) {
    const lines = [
      ...day.appointments.map((i) => `${when(i)} ${i.title}`),
      ...day.due.map((i) => `Due: ${i.title}`),
    ];
    if (lines.length) parts.push(`${formatWeekday(day.date)} ${formatShortDate(day.date)}:\n${list(lines)}`);
  }
  if (week.trips.length) parts.push(`Travel:\n${list(week.trips.map((t) => tripLine(t, today)))}`);
  if (parts.length === 1) parts.push("A quiet week. Nothing booked or due.");
  return parts.join("\n\n");
}
