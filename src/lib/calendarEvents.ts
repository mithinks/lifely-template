// Everything that goes on the calendar: appointments from every section
// (repeating ones on each of their dates), trips across each day they
// cover, multi-day events, flights and holidays. Used by the home page card
// and the calendar page.

import type { ItemWithSubtasks, Section } from "@/lib/types";
import { holidaysBetween } from "@/lib/holidays";
import { isKind } from "@/lib/sections";
import { SHOW_HOLIDAYS } from "@/config/lifely";
import { addDays, addMonths, formatTime } from "@/lib/dates";
import { atOccurrence, occurrenceDates } from "@/lib/recurrence";
import { flightAsAppointment, formatLocalTime } from "@/lib/flights";

export type CalendarEvent = {
  id: string;
  title: string;
  /** Picks the colors: the item's section, or red for a holiday. */
  section: Section | "holiday";
  date: string; // "YYYY-MM-DD"
  time?: string; // "2:00 PM", missing for all-day items like trips
  /** Tapping the event opens this item for editing. Holidays have none. */
  item?: ItemWithSubtasks;
  at: number; // for sorting within a day
};

/** Days to shade on the calendar: days away on a trip, and holidays. */
export type DayMarks = { away: Set<string>; holiday: Set<string> };

export function dayMarks(events: CalendarEvent[]): DayMarks {
  const away = new Set<string>();
  const holiday = new Set<string>();
  for (const e of events) {
    if (e.section === "holiday") holiday.add(e.date);
    else if (isKind(e.section, "trips") && !e.time) away.add(e.date); // a trip, not a flight
  }
  return { away, holiday };
}

/** The pastel pair for an event: its section's, or red for a holiday. */
export function eventColors(e: CalendarEvent) {
  return { background: `var(--${e.section}-bg)`, color: `var(--${e.section}-ink)` };
}

/** The shading class for a day: away on a trip wins over a holiday. */
export function dayShade(marks: DayMarks, date: string, away: string, holiday: string): string {
  return marks.away.has(date) ? away : marks.holiday.has(date) ? holiday : "";
}

/**
 * Everything with a time, plus trips across each day they cover. Repeating
 * appointments are listed on each date from 3 months back to 2 years ahead.
 */
export function calendarEvents(items: ItemWithSubtasks[], today: string): CalendarEvent[] {
  const from = addMonths(today, -3);
  const to = addMonths(today, 24);
  const allDay: CalendarEvent[] = [];
  const timed: CalendarEvent[] = [];

  for (const i of items) {
    if (i.parentId) continue;
    if (i.startsAt) {
      for (const date of occurrenceDates(i, from, to)) {
        const shown = atOccurrence(i, date);
        timed.push({ id: i.id, title: i.title, section: i.section, date, time: formatTime(shown.startsAt!), item: shown, at: Date.parse(shown.startsAt!) });
      }
    } else if (i.startDate) {
      for (let d = i.startDate; d <= (i.endDate ?? i.startDate); d = addDays(d, 1)) {
        allDay.push({ id: i.id, title: i.title, section: i.section, date: d, item: i, at: 0 });
      }
    }
    (i.flights ?? []).forEach((f, n) => {
      const date = f.departs.slice(0, 10);
      if (date < from || date > to) return;
      const shown = flightAsAppointment(i, f, n);
      timed.push({ id: shown.id, title: shown.title, section: i.section, date, time: formatLocalTime(f.departs), item: shown, at: Date.parse(shown.startsAt!) });
    });
  }
  const holidays: CalendarEvent[] = (SHOW_HOLIDAYS ? holidaysBetween(from, to) : []).map((h) => ({
    id: `holiday:${h.date}:${h.name}`, title: h.name, section: "holiday", date: h.date, at: 0,
  }));
  // Holidays first on each day, then all-day items (trips, multi-day events), then appointments in time order.
  return [...holidays, ...allDay, ...timed.sort((a, b) => a.at - b.at)];
}
