// Flights on trips. A flight isn't its own row: it lives on its trip. To
// show it in Today and the calendar, we make a stand-in appointment for it
// that points back at the trip (`flightOf`), so tapping it opens the trip.
//
// Flight times are the local times printed on the ticket ("YYYY-MM-DDTHH:MM").
// They're shown exactly as entered.

import type { Flight, Item, ItemWithSubtasks } from "./types";
import { zonedISO } from "./dates";
import { isKind } from "./sections";

/** "Alaska AS 123", "AS 123", or "Flight" if neither is filled in. */
export function flightName(f: Flight): string {
  return [f.airline, f.number].filter(Boolean).join(" ") || "Flight";
}

/** "SFO → PDX" */
export function flightRoute(f: Flight): string {
  return `${f.from} → ${f.to}`;
}

/** "Wed, Nov 25, 8:00 AM" from "2026-11-25T08:00", read as written (no time zone shifting). */
export function formatLocal(local: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(`${local}:00Z`));
}

/** Just the time: "8:00 AM". */
export function formatLocalTime(local: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" }).format(
    new Date(`${local}:00Z`),
  );
}

/** Stand-in appointments for every flight leaving on `date`, from all trips. */
export function flightsOn(items: ItemWithSubtasks[], date: string): ItemWithSubtasks[] {
  const out: ItemWithSubtasks[] = [];
  for (const trip of items) {
    if (!isKind(trip.section, "trips") || !trip.flights?.length) continue;
    trip.flights.forEach((f, n) => {
      if (f.departs.slice(0, 10) !== date) return;
      out.push(flightAsAppointment(trip, f, n));
    });
  }
  return out;
}

/** Every flight's departure date, for the calendar. */
export function flightDates(trip: Item): string[] {
  return (trip.flights ?? []).map((f) => f.departs.slice(0, 10));
}

export function flightAsAppointment(trip: ItemWithSubtasks, f: Flight, n: number): ItemWithSubtasks {
  const sameDayArrival = f.arrives && f.arrives.slice(0, 10) === f.departs.slice(0, 10);
  return {
    id: `${trip.id}:flight:${n}`,
    section: trip.section,
    title: `${flightName(f)}: ${flightRoute(f)}`,
    // Placed in your time zone only so the day's list sorts sensibly.
    startsAt: zonedISO(f.departs.slice(0, 10), f.departs.slice(11, 16)),
    endsAt: sameDayArrival ? zonedISO(f.arrives!.slice(0, 10), f.arrives!.slice(11, 16)) : undefined,
    notes: [trip.title, f.confirmation && `Confirmation ${f.confirmation}`].filter(Boolean).join(". "),
    status: "open",
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
    flightOf: trip,
    subtasks: [],
  };
}
