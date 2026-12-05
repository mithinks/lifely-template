// Checks what comes in from the page or from Instinct before it is saved.
// Anything unexpected is rejected with a plain message. Sending null for a
// field clears it.

import type { Cadence, Item, MonthDay } from "@/lib/types";
import { SECTION_IDS } from "@/lib/sections";

export type ItemInput = Partial<Item> & { subtasks?: SubtaskInput[] };
export type SubtaskInput = { id?: string; title: string; status?: "open" | "done" };

/** A rule break the person can fix. Shown to them as is. */
export class InputError extends Error {
  name = "InputError";
}

/** Checked by name, since the bundler can load this file more than once. */
export function isInputError(error: unknown): error is InputError {
  return error instanceof Error && error.name === "InputError";
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function text(value: unknown, field: string, max = 500): string {
  if (typeof value !== "string") throw new InputError(`${field} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new InputError(`${field} is too long.`);
  return trimmed;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], field: string): T {
  if (!options.includes(value as T)) throw new InputError(`${field} must be one of: ${options.join(", ")}.`);
  return value as T;
}

function date(value: unknown, field: string): string {
  if (typeof value !== "string" || !DATE.test(value) || isNaN(Date.parse(value))) {
    throw new InputError(`${field} must be a date like 2026-11-21.`);
  }
  return value;
}

function dateTime(value: unknown, field: string): string {
  if (typeof value !== "string" || isNaN(Date.parse(value))) {
    throw new InputError(`${field} must be a date and time like 2026-11-21T15:00:00-08:00.`);
  }
  return value;
}

function monthDay(value: unknown): MonthDay {
  const m = value as Record<string, unknown>;
  if (![1, 2, 3, 4, -1].includes(m?.week as number)) throw new InputError("Month week must be 1, 2, 3, 4 or -1 (the last).");
  if (!Number.isInteger(m.day) || (m.day as number) < 0 || (m.day as number) > 6) {
    throw new InputError("Month day must be a number from 0 (Sunday) to 6 (Saturday).");
  }
  return { week: m.week as MonthDay["week"], day: m.day as number };
}

function cadence(value: unknown): Cadence {
  const c = value as Record<string, unknown>;
  const whole = (n: unknown, field: string) => {
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 365) {
      throw new InputError(`${field} must be a whole number from 1 to 365.`);
    }
    return n;
  };
  if (c?.kind === "perWeek") return { kind: "perWeek", times: Math.min(whole(c.times, "Times per week"), 7) };
  if (c?.kind === "monthDay") return { kind: "monthDay", ...monthDay(c) };
  if (c?.kind === "every") {
    return { kind: "every", count: whole(c.count, "How often"), unit: oneOf(c.unit, ["day", "week", "month"] as const, "Unit") };
  }
  throw new InputError('Cadence must be { kind: "every", count, unit } or { kind: "perWeek", times } or { kind: "monthDay", week, day }.');
}

function repeat(value: unknown) {
  const r = value as Record<string, unknown>;
  if (typeof r?.every !== "number" || !Number.isInteger(r.every) || r.every < 1 || r.every > 365) {
    throw new InputError("Repeat every must be a whole number from 1 to 365.");
  }
  const unit = oneOf(r.unit, ["day", "week", "month", "year"] as const, "Repeat unit");
  let days: number[] | undefined;
  if (r.days !== undefined && r.days !== null) {
    if (unit !== "week") throw new InputError("Repeat days only work with weekly repeats.");
    if (!Array.isArray(r.days) || !r.days.length || !r.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
      throw new InputError("Repeat days must be a list of numbers from 0 (Sunday) to 6 (Saturday).");
    }
    days = [...new Set(r.days as number[])].sort((a, b) => a - b);
  }
  let md: MonthDay | undefined;
  if (r.monthDay !== undefined && r.monthDay !== null) {
    if (unit !== "month") throw new InputError("Repeat monthDay only works with monthly repeats.");
    md = monthDay(r.monthDay);
  }
  return {
    every: r.every,
    unit,
    ...(days ? { days } : {}),
    ...(md ? { monthDay: md } : {}),
    ...(r.until ? { until: date(r.until, "Repeat until") } : {}),
  };
}

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function flights(value: unknown) {
  if (!Array.isArray(value) || value.length > 10) throw new InputError("Flights must be a list of up to 10.");
  return value.map((raw, n) => {
    const f = (raw ?? {}) as Record<string, unknown>;
    const label = `Flight ${n + 1}`;
    const opt = (v: unknown, field: string) => (v === undefined || v === null || v === "" ? undefined : text(v, `${label} ${field}`, 60));
    const from = opt(f.from, "from");
    const to = opt(f.to, "to");
    if (!from || !to) throw new InputError(`${label} needs where it leaves from and goes to.`);
    if (typeof f.departs !== "string" || !LOCAL_TIME.test(f.departs)) {
      throw new InputError(`${label} needs a departure date and time like 2026-11-25T08:00.`);
    }
    const arrives = f.arrives ? String(f.arrives) : undefined;
    if (arrives && !LOCAL_TIME.test(arrives)) throw new InputError(`${label} arrival must look like 2026-11-25T09:45.`);
    const flight = {
      airline: opt(f.airline, "airline"),
      number: opt(f.number, "number"),
      from,
      to,
      departs: f.departs,
      arrives,
      confirmation: opt(f.confirmation, "confirmation"),
    };
    for (const key of Object.keys(flight) as (keyof typeof flight)[]) if (flight[key] === undefined) delete flight[key];
    return flight;
  });
}

/** Turn raw JSON into a safe set of item fields. Unknown fields are ignored. */
export function parseItemInput(raw: unknown): ItemInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new InputError("Send a JSON object.");
  const body = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  const set = (key: keyof ItemInput, parse: (v: unknown) => unknown) => {
    if (!(key in body)) return;
    out[key] = body[key] === null || body[key] === "" ? undefined : parse(body[key]);
  };

  set("section", (v) => oneOf(v, SECTION_IDS, "Section"));
  set("title", (v) => text(v, "Title", 200));
  set("notes", (v) => text(v, "Notes", 2000));
  set("priority", (v) => oneOf(v, ["low", "medium", "high"] as const, "Priority"));
  set("dueDate", (v) => date(v, "Due date"));
  set("startsAt", (v) => dateTime(v, "Start time"));
  set("endsAt", (v) => dateTime(v, "End time"));
  set("startDate", (v) => date(v, "Start date"));
  set("endDate", (v) => date(v, "End date"));
  set("location", (v) => text(v, "Location", 200));
  set("cadence", cadence);
  set("repeat", repeat);
  set("flights", (v) => (Array.isArray(v) && v.length === 0 ? undefined : flights(v)));
  set("category", (v) => oneOf(v, ["groceries", "household", "wants"] as const, "Category"));
  set("gift", (v) => text(v, "Gift", 200));
  set("status", (v) => oneOf(v, ["open", "done"] as const, "Status"));
  set("snoozedUntil", (v) => date(v, "Snoozed until"));
  set("doneDates", (v) => {
    if (!Array.isArray(v)) throw new InputError("Done dates must be a list of dates.");
    return v.map((d) => date(d, "Done date"));
  });
  set("subtasks", (v) => {
    if (!Array.isArray(v)) throw new InputError("Subtasks must be a list.");
    return v.map((s) => ({
      id: typeof s?.id === "string" ? s.id : undefined,
      title: text(s?.title, "Subtask", 200),
      status: s?.status === "done" ? "done" : "open",
    }));
  });

  if ("title" in out && !out.title) throw new InputError("Give it a title.");
  return out as ItemInput;
}
