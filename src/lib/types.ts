// The one item model every section shares.
// Each Item is shaped like a database row (a Notion page), so an
// appointment or a chore can show up in Today and the Calendar without
// being copied anywhere.

/**
 * Which category an item belongs to: "calendar", or one of the ids in
 * src/config/lifely.ts. See src/lib/sections.ts for what each one does.
 */
export type Section = string;

export type Priority = "low" | "medium" | "high";

export type ShoppingCategory = "groceries" | "household" | "wants";

/** How often a chore or self care task comes round. */
export type Cadence =
  /** Every N days, weeks or months, counted from the last time it was done.
      e.g. sheets every 2 weeks, plants every 2 days, dentist every 6 months */
  | { kind: "every"; count: number; unit: "day" | "week" | "month" }
  /** A number of times per week (Monday to Sunday), e.g. exercise 4x a week */
  | { kind: "perWeek"; times: number }
  /** On a set day of every month, e.g. the last Sunday. Comes round each month
      whenever it was last done (doing it up to 6 days early counts). */
  | { kind: "monthDay"; week: MonthWeek; day: number };

/** Which week of the month: 1 to 4, or -1 for the last. */
export type MonthWeek = 1 | 2 | 3 | 4 | -1;

/** "The last Sunday" of a month: day is 0 = Sunday ... 6 = Saturday. */
export type MonthDay = { week: MonthWeek; day: number };

/** How often an appointment repeats, from its first date. */
export type Repeat = {
  every: number;
  unit: "day" | "week" | "month" | "year";
  /** Weekly only: which days, 0 = Sunday ... 6 = Saturday. Mon to Fri is "every weekday". */
  days?: number[];
  /** Monthly only: on a set weekday instead of the same date, e.g. the last Sunday. */
  monthDay?: MonthDay;
  /** Last date it can happen on, "YYYY-MM-DD". */
  until?: string;
};

/** A flight on a trip. Times are local to the airport, as on the ticket: "YYYY-MM-DDTHH:MM". */
export type Flight = {
  airline?: string;
  number?: string;
  from: string;
  to: string;
  departs: string;
  arrives?: string;
  confirmation?: string;
};

export type Item = {
  id: string;
  section: Section;
  title: string;
  notes?: string;

  priority?: Priority;
  /** Calendar date, "YYYY-MM-DD", in your time zone. */
  dueDate?: string;

  /** Timed appointments: ISO date-time with offset. */
  startsAt?: string;
  endsAt?: string;
  /** All-day spans such as trips: "YYYY-MM-DD". */
  startDate?: string;
  endDate?: string;
  location?: string;
  /** Trips only: flights there and back. */
  flights?: Flight[];
  /** Appointments only: repeats on a schedule. */
  repeat?: Repeat;
  /** Not stored. Set when showing one date of a repeating appointment: the series' own times. */
  series?: { startsAt: string; endsAt?: string };
  /** Not stored. Set on a flight shown in Today or the calendar: the trip it belongs to. */
  flightOf?: ItemWithSubtasks;

  /** Chores and self care. */
  cadence?: Cadence;
  /** Days a repeating task was done, "YYYY-MM-DD", newest last. */
  doneDates?: string[];

  /** Shopping list only. */
  category?: ShoppingCategory;
  /** Gifts categories only: what you got them. */
  gift?: string;

  status: "open" | "done";
  completedAt?: string;

  /** Postponed: hidden from Today until this date, "YYYY-MM-DD". */
  snoozedUntil?: string;

  /** Subtasks are their own rows that point at their parent. */
  parentId?: string;
  /** A subtask's place in its list (0, 1, 2...). */
  order?: number;

  createdAt: string;
  updatedAt: string;
};

/** An item with its subtasks attached, ready to show. */
export type ItemWithSubtasks = Item & { subtasks: Item[] };

export const CATEGORY_LABELS: Record<ShoppingCategory, string> = {
  groceries: "Groceries",
  household: "Household",
  wants: "Personal wants",
};
