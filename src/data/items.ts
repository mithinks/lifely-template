// Sample items, shaped like real database rows, so a brand new Lifely has
// something to show before Notion is connected. Dates are relative to today.
// Only used to fill the local file (.data/items.json); never sent to Notion
// unless you run `npm run notion:import`.

import type { Item } from "@/lib/types";
import { addDays, addMonths, todayPT, TIME_ZONE } from "@/lib/dates";

/** "YYYY-MM-DD" + "HH:MM" in your time zone, as an ISO string with offset. */
function atPT(date: string, time: string): string {
  const probe = new Date(`${date}T${time}:00Z`);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(probe)
    .find((p) => p.type === "timeZoneName")
    ?.value.replace("GMT", "");
  return `${date}T${time}:00${offset || "-08:00"}`;
}

type Draft = Omit<Item, "createdAt" | "updatedAt" | "status"> & Partial<Item>;

export function buildMockItems(): Item[] {
  const today = todayPT();
  const d = (days: number) => addDays(today, days);
  const stamp = `${d(-14)}T09:00:00-08:00`;
  const row = (item: Draft): Item => ({ status: "open", createdAt: stamp, updatedAt: stamp, ...item });
  const done = { status: "done" as const, completedAt: stamp };

  return [
    // Calendar
    row({ id: "cal-1", section: "calendar", title: "Coffee with Jess", startsAt: atPT(today, "10:00"), endsAt: atPT(today, "11:00"), location: "Sightglass" }),
    row({ id: "cal-2", section: "calendar", title: "Team planning call", startsAt: atPT(today, "14:00"), endsAt: atPT(today, "15:00") }),
    row({ id: "cal-3", section: "calendar", title: "Dinner at Mom's", startsAt: atPT(d(2), "18:30") }),
    row({ id: "cal-4", section: "calendar", title: "Haircut", startsAt: atPT(d(4), "12:00"), location: "Rudy's" }),
    row({ id: "cal-5", section: "calendar", title: "Book club", startsAt: atPT(d(12), "19:00") }),
    row({ id: "cal-6", section: "calendar", title: "Holiday party", startsAt: atPT(d(22), "18:00") }),

    // To-do list
    row({ id: "todo-1", section: "todo", title: "Renew car registration", priority: "high", dueDate: d(0) }),
    row({ id: "todo-2", section: "todo", title: "Call the bank about the card fee", priority: "high" }),
    row({ id: "todo-3", section: "todo", title: "Return the blue jacket", priority: "low", dueDate: d(3) }),
    row({ id: "todo-4", section: "todo", title: "Back up phone photos", priority: "low" }),
    row({ id: "todo-5", section: "todo", title: "Pay the water bill", dueDate: d(-1) }),
    row({ id: "todo-6", section: "todo", title: "Schedule the car service", priority: "medium" }),
    row({ id: "todo-7", section: "todo", title: "Send thank-you cards", dueDate: d(10) }),
    row({ id: "todo-8", section: "todo", title: "Update the budget spreadsheet", dueDate: d(30) }),
    row({ id: "todo-9", section: "todo", title: "Cancel the old gym membership", priority: "medium", ...done }),

    // Chores, each on its own cadence
    row({ id: "chore-1", section: "chores", title: "Wash the sheets", cadence: { kind: "every", count: 2, unit: "week" }, doneDates: [d(-14)] }),
    row({ id: "chore-2", section: "chores", title: "Water the plants", cadence: { kind: "every", count: 2, unit: "day" }, doneDates: [d(-2)] }),
    row({ id: "chore-3", section: "chores", title: "Take out recycling", cadence: { kind: "every", count: 1, unit: "week" }, doneDates: [d(-3)] }),
    row({ id: "chore-4", section: "chores", title: "Clean the bathroom", cadence: { kind: "every", count: 1, unit: "week" }, doneDates: [d(-8)] }),
    row({ id: "chore-5", section: "chores", title: "Vacuum", cadence: { kind: "every", count: 4, unit: "day" }, doneDates: [d(-1)] }),

    // Upcoming travel, with to-dos per trip
    row({ id: "trip-1", section: "travel", title: "Portland for Thanksgiving", startDate: d(5), endDate: d(8), location: "Portland, OR" }),
    row({ id: "trip-1a", section: "travel", parentId: "trip-1", title: "Book flights", ...done }),
    row({ id: "trip-1b", section: "travel", parentId: "trip-1", title: "Book hotel" }),
    row({ id: "trip-1c", section: "travel", parentId: "trip-1", title: "Arrange a pet sitter" }),
    row({ id: "trip-2", section: "travel", title: "Tahoe ski weekend", startDate: d(42), endDate: d(44), location: "Lake Tahoe" }),
    row({ id: "trip-2a", section: "travel", parentId: "trip-2", title: "Rent skis" }),

    // Self care, on cadences
    row({ id: "self-1", section: "selfcare", title: "Exercise", cadence: { kind: "perWeek", times: 4 }, doneDates: [d(-3), d(-1)] }),
    row({ id: "self-2", section: "selfcare", title: "Nails", cadence: { kind: "every", count: 4, unit: "week" }, doneDates: [d(-28)] }),
    row({ id: "self-3", section: "selfcare", title: "Wax", cadence: { kind: "every", count: 4, unit: "week" }, doneDates: [d(-12)] }),
    row({ id: "self-4", section: "selfcare", title: "Dentist cleaning", cadence: { kind: "every", count: 6, unit: "month" }, doneDates: [addMonths(today, -5)] }),
    row({ id: "self-5", section: "selfcare", title: "Doctor check-up", cadence: { kind: "every", count: 12, unit: "month" }, doneDates: [addMonths(today, -12)] }),
    row({ id: "self-6", section: "selfcare", title: "Physical therapy", startsAt: atPT(today, "16:30"), location: "Dr. Patel" }),

    // Shopping list
    row({ id: "shop-1", section: "shopping", title: "Milk", category: "groceries", priority: "high" }),
    row({ id: "shop-2", section: "shopping", title: "Spinach", category: "groceries", priority: "medium" }),
    row({ id: "shop-3", section: "shopping", title: "Suitcase", category: "wants", dueDate: d(4), notes: "Before Portland" }),
    row({ id: "shop-4", section: "shopping", title: "Dish soap", category: "household", priority: "medium" }),
    row({ id: "shop-5", section: "shopping", title: "Light bulbs", category: "household", priority: "low" }),
    row({ id: "shop-6", section: "shopping", title: "New running shoes", category: "wants", priority: "low" }),
  ];
}
