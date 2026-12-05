// Talking to Notion: a tiny API client plus the mapping between our Item
// and a row (page) in the "Life admin" Notion database.
//
// This file has no runtime imports on purpose, so the setup script in
// scripts/ can use it directly with Node. Only server code should import it.
//
// Uses Notion API version 2026-03-11, where a database holds "data sources"
// and rows live in a data source.

import type { Cadence, Flight, Item, MonthDay, Priority, Repeat, Section, ShoppingCategory } from "./types";

export const NOTION_VERSION = "2026-03-11";
const API = "https://api.notion.com/v1";

// ---------------------------------------------------------------- client

export class NotionError extends Error {
  status: number;
  code: string;
  // Written out longhand (no `public` shorthand) so Node can run this file directly.
  constructor(status: number, code: string, message: string) {
    super(`Notion ${status} ${code}: ${message}`);
    this.name = "NotionError";
    this.status = status;
    this.code = code;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Call the Notion API, waiting and retrying when Notion says "slow down". */
export async function notion<T = Record<string, unknown>>(
  token: string,
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: unknown,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const wait = Number(res.headers.get("retry-after")) || 2 ** attempt;
      await sleep(wait * 1000 + Math.random() * 300);
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new NotionError(res.status, json.code ?? "error", json.message ?? res.statusText);
    return json as T;
  }
}

// ---------------------------------------------------------------- schema

/** Column names in Notion. Change a name here and in Notion together. */
export const P = {
  title: "Title",
  section: "Section",
  notes: "Notes",
  priority: "Priority",
  dueDate: "Due date",
  startsAt: "Starts at",
  endsAt: "Ends at",
  startDate: "Trip start",
  endDate: "Trip end",
  location: "Location",
  repeats: "Repeats",
  doneDates: "Done dates",
  category: "Category",
  gift: "Gift",
  done: "Done",
  completedAt: "Completed at",
  snoozedUntil: "Postponed until",
  parentId: "Parent ID",
  order: "Order",
  repeat: "Appointment repeats",
  flights: "Flights",
} as const;

const options = (names: string[]) => ({ options: names.map((name) => ({ name })) });

/** The columns the setup script creates. */
export const DATABASE_PROPERTIES = {
  [P.title]: { title: {} },
  [P.section]: {
    // The starting categories. Notion adds an option by itself the first
    // time an item is saved in a new category.
    select: options(["calendar", "todo", "travel", "selfcare", "chores", "shopping"]),
  },
  [P.notes]: { rich_text: {} },
  [P.priority]: { select: options(["high", "medium", "low"]) },
  [P.dueDate]: { date: {} },
  [P.startsAt]: { date: {} },
  [P.endsAt]: { date: {} },
  [P.startDate]: { date: {} },
  [P.endDate]: { date: {} },
  [P.location]: { rich_text: {} },
  [P.repeats]: { rich_text: {} },
  [P.doneDates]: { rich_text: {} },
  [P.category]: { select: options(["groceries", "household", "wants"]) },
  [P.gift]: { rich_text: {} },
  [P.done]: { checkbox: {} },
  [P.completedAt]: { date: {} },
  [P.snoozedUntil]: { date: {} },
  [P.parentId]: { rich_text: {} },
  [P.order]: { number: { format: "number" } },
  [P.repeat]: { rich_text: {} },
  [P.flights]: { rich_text: {} },
};

/**
 * Flights as text, one per line, so they read well in Notion and can be typed there:
 *   Alaska | AS 123 | SFO | PDX | 2026-11-25 08:00 | 2026-11-25 09:45 | ABC123
 * (airline | number | from | to | departs | arrives | confirmation; blanks allowed except from, to, departs)
 */
export function flightsToText(flights: Flight[]): string {
  return flights
    .map((f) =>
      [f.airline, f.number, f.from, f.to, f.departs.replace("T", " "), f.arrives?.replace("T", " "), f.confirmation]
        .map((v) => (v ?? "").replace(/[|\n]/g, " ").trim())
        .join(" | "),
    )
    .join("\n");
}

export function textToFlights(text: string): Flight[] {
  const time = (v: string) => {
    const m = v.trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})$/);
    return m ? `${m[1]}T${m[2].padStart(2, "0")}:${m[3]}` : undefined;
  };
  return text
    .split(/\r?\n/)
    .map((line) => line.split("|").map((p) => p.trim()))
    .filter((parts) => parts.length >= 5)
    .map(([airline, number, from, to, departs, arrives, confirmation]) => {
      const f: Flight = { from, to, departs: time(departs) ?? "" };
      if (airline) f.airline = airline;
      if (number) f.number = number;
      const landed = arrives ? time(arrives) : undefined;
      if (landed) f.arrives = landed;
      if (confirmation) f.confirmation = confirmation;
      return f;
    })
    .filter((f) => f.from && f.to && f.departs);
}

// ---------------------------------------------------------------- cadence as text

/** Cadence as words you can also type in Notion: "every 2 weeks", "4 per week". */
export function cadenceToText(c: Cadence): string {
  if (c.kind === "perWeek") return `${c.times} per week`;
  if (c.kind === "monthDay") return `${monthDayToText(c)} of every month`;
  return c.count === 1 ? `every ${c.unit}` : `every ${c.count} ${c.unit}s`;
}

export function textToCadence(text: string): Cadence | undefined {
  const t = text.trim().toLowerCase();
  const md = t.match(MONTH_DAY);
  if (md && !md[3]) return { kind: "monthDay", ...textToMonthDay(md) };
  const perWeek = t.match(/^(\d+)\s*(x|times)?\s*(per|a)\s*week$/);
  if (perWeek) return { kind: "perWeek", times: Math.min(Math.max(Number(perWeek[1]), 1), 7) };
  const every = t.match(/^every\s*(\d+|other)?\s*(day|week|month)s?$/);
  if (every) {
    const count = every[1] === "other" ? 2 : Number(every[1] ?? 1);
    return { kind: "every", count: Math.max(count, 1), unit: every[2] as "day" | "week" | "month" };
  }
  return undefined;
}

const DAY_WORDS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const WEEK_WORDS: Record<string, MonthDay["week"]> = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, last: -1 };
const DAY_FULL = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** "last sunday of every month", "first mon of every 2 months" */
const MONTH_DAY = /^(first|1st|second|2nd|third|3rd|fourth|4th|last)\s+([a-z]+)\s+of\s+every\s*(\d+|other)?\s*months?$/;

function monthDayToText(md: MonthDay): string {
  const week = Object.entries(WEEK_WORDS).find(([, n]) => n === md.week)![0];
  return `${week} ${DAY_FULL[md.day]}`;
}

function textToMonthDay(m: RegExpMatchArray): MonthDay {
  return { week: WEEK_WORDS[m[1]], day: Math.max(DAY_WORDS.indexOf(m[2].slice(0, 3)), 0) };
}

/** Appointment repeats as words: "every weekday", "every 2 weeks on mon, wed until 2027-06-01". */
export function repeatToText(r: Repeat): string {
  let base = r.every === 1 ? `every ${r.unit}` : `every ${r.every} ${r.unit}s`;
  if (r.unit === "month" && r.monthDay) base = `${monthDayToText(r.monthDay)} of ${base}`;
  const days = [...new Set(r.days ?? [])].sort((a, b) => a - b);
  if (r.unit === "week" && r.every === 1 && days.join() === "1,2,3,4,5") base = "every weekday";
  else if (r.unit === "week" && days.length) base += ` on ${days.map((d) => DAY_WORDS[d]).join(", ")}`;
  return r.until ? `${base} until ${r.until}` : base;
}

export function textToRepeat(text: string): Repeat | undefined {
  const words: Record<string, string> = {
    weekdays: "every weekday", daily: "every day", weekly: "every week", biweekly: "every 2 weeks", monthly: "every month", yearly: "every year", annually: "every year",
  };
  const t = text.trim().toLowerCase().replace(/^(weekdays|daily|weekly|biweekly|monthly|yearly|annually)\b/, (w) => words[w]);
  const until = t.match(/\s+until\s+(\d{4}-\d{2}-\d{2})$/)?.[1];
  const rest = until ? t.slice(0, t.lastIndexOf(" until")).trim() : t;
  const withUntil = (r: Repeat): Repeat => (until ? { ...r, until } : r);

  if (/^every\s+weekday$/.test(rest)) return withUntil({ every: 1, unit: "week", days: [1, 2, 3, 4, 5] });
  const md = rest.match(MONTH_DAY);
  if (md) {
    const every = Math.max(md[3] === "other" ? 2 : Number(md[3] ?? 1), 1);
    return withUntil({ every, unit: "month", monthDay: textToMonthDay(md) });
  }
  const m = rest.match(/^every\s*(\d+|other)?\s*(day|week|month|year)s?(?:\s+on\s+(.+))?$/);
  if (!m) return undefined;
  const every = Math.max(m[1] === "other" ? 2 : Number(m[1] ?? 1), 1);
  const unit = m[2] as Repeat["unit"];
  const days = m[3]
    ?.split(/[\s,]+/)
    .map((w) => DAY_WORDS.indexOf(w.slice(0, 3)))
    .filter((d) => d >= 0);
  const picked = unit === "week" && days?.length ? { days: [...new Set(days)].sort((a, b) => a - b) } : {};
  return withUntil({ every, unit, ...picked });
}

// ---------------------------------------------------------------- writing

const text = (value?: string) =>
  value
    ? (value.match(/[\s\S]{1,2000}/g) ?? []).slice(0, 100).map((content) => ({ type: "text", text: { content } }))
    : [];
const select = (value?: string) => (value ? { name: value } : null);
const date = (value?: string) => (value ? { start: value } : null);

/** An Item (minus ids and timestamps) as Notion property values. */
export function toNotionProperties(item: Omit<Item, "id" | "createdAt" | "updatedAt">) {
  return {
    [P.title]: { title: text(item.title) },
    [P.section]: { select: select(item.section) },
    [P.notes]: { rich_text: text(item.notes) },
    [P.priority]: { select: select(item.priority) },
    [P.dueDate]: { date: date(item.dueDate) },
    [P.startsAt]: { date: date(item.startsAt) },
    [P.endsAt]: { date: date(item.endsAt) },
    [P.startDate]: { date: date(item.startDate) },
    [P.endDate]: { date: date(item.endDate) },
    [P.location]: { rich_text: text(item.location) },
    [P.repeats]: { rich_text: text(item.cadence && cadenceToText(item.cadence)) },
    // Only recent history is needed to work out what is due.
    [P.doneDates]: { rich_text: text((item.doneDates ?? []).slice(-60).join(", ")) },
    [P.category]: { select: select(item.category) },
    [P.gift]: { rich_text: text(item.gift) },
    [P.done]: { checkbox: item.status === "done" },
    [P.completedAt]: { date: date(item.completedAt) },
    [P.snoozedUntil]: { date: date(item.snoozedUntil) },
    [P.parentId]: { rich_text: text(item.parentId) },
    [P.order]: { number: item.order ?? null },
    [P.repeat]: { rich_text: text(item.repeat && repeatToText(item.repeat)) },
    [P.flights]: { rich_text: text(item.flights?.length ? flightsToText(item.flights) : undefined) },
  };
}

// ---------------------------------------------------------------- reading

type NotionProp = {
  type: string;
  title?: { plain_text: string }[];
  rich_text?: { plain_text: string }[];
  select?: { name: string } | null;
  date?: { start: string } | null;
  checkbox?: boolean;
  number?: number | null;
};

export type NotionPage = {
  id: string;
  created_time: string;
  last_edited_time: string;
  in_trash?: boolean;
  properties: Record<string, NotionProp>;
};

/** A Notion row as an Item. Rows without a section or title are skipped (undefined). */
export function fromNotionPage(page: NotionPage): Item | undefined {
  const p = page.properties;
  const str = (name: string) => {
    const prop = p[name];
    const parts = prop?.title ?? prop?.rich_text ?? [];
    return parts.map((t) => t.plain_text).join("").trim() || undefined;
  };
  const sel = (name: string) => p[name]?.select?.name || undefined;
  const day = (name: string) => p[name]?.date?.start?.slice(0, 10) || undefined;
  const moment = (name: string) => p[name]?.date?.start || undefined;

  const section = sel(P.section);
  const title = str(P.title);
  if (!section || !title) return undefined;

  const repeats = str(P.repeats);
  const apptRepeats = str(P.repeat);
  // Read flights raw (not trimmed into one line) so each line stays a flight.
  const flightsText = (p[P.flights]?.rich_text ?? []).map((t) => t.plain_text).join("");
  const doneDates = str(P.doneDates)
    ?.split(/[,\s]+/)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const priority = sel(P.priority);
  const category = sel(P.category);

  const item: Item = {
    id: page.id,
    section: section as Section,
    title,
    notes: str(P.notes),
    priority: priority && ["high", "medium", "low"].includes(priority) ? (priority as Priority) : undefined,
    dueDate: day(P.dueDate),
    startsAt: moment(P.startsAt),
    endsAt: moment(P.endsAt),
    startDate: day(P.startDate),
    endDate: day(P.endDate),
    location: str(P.location),
    cadence: repeats ? textToCadence(repeats) : undefined,
    doneDates: doneDates?.length ? doneDates : undefined,
    category: category && ["groceries", "household", "wants"].includes(category) ? (category as ShoppingCategory) : undefined,
    gift: str(P.gift),
    status: p[P.done]?.checkbox ? "done" : "open",
    completedAt: moment(P.completedAt),
    snoozedUntil: day(P.snoozedUntil),
    parentId: str(P.parentId),
    order: typeof p[P.order]?.number === "number" ? p[P.order].number! : undefined,
    repeat: apptRepeats && moment(P.startsAt) ? textToRepeat(apptRepeats) : undefined,
    flights: flightsText ? textToFlights(flightsText) : undefined,
    createdAt: page.created_time,
    updatedAt: page.last_edited_time,
  };
  for (const key of Object.keys(item) as (keyof Item)[]) if (item[key] === undefined) delete item[key];
  return item;
}

/** Every live row in the data source, following Notion's pages of 100. */
export async function queryAll(token: string, dataSourceId: string): Promise<NotionPage[]> {
  const pages: NotionPage[] = [];
  let cursor: string | undefined;
  do {
    const res = await notion<{ results: NotionPage[]; has_more: boolean; next_cursor: string | null }>(
      token,
      "POST",
      `/data_sources/${dataSourceId}/query`,
      {
        page_size: 100,
        // Oldest first, so subtasks keep the order they were added in.
        sorts: [{ timestamp: "created_time", direction: "ascending" }],
        ...(cursor ? { start_cursor: cursor } : {}),
      },
    );
    pages.push(...res.results.filter((r) => r.properties && !r.in_trash));
    cursor = res.has_more && res.next_cursor ? res.next_cursor : undefined;
  } while (cursor);
  return pages;
}

/** Notion page ids are UUIDs, with or without dashes. Anything else is not ours. */
export function isNotionId(id: string): boolean {
  return /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(id);
}
