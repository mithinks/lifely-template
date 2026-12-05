"use client";

// The add / edit window. One form for every section: a title, then optional
// priority and due date, an optional date and time (which makes it an
// appointment) or an all-day / multi-day event, and an optional repeat. Trips and gifts keep
// their own fields (dates and flights; the gift).
//
// How "Repeats" is saved depends on whether there's a date and time:
//   with a time:    a repeating appointment (`repeat`), e.g. every Monday at 2
//   without a time: a repeating reminder (`cadence`), e.g. nails every 4 weeks.
//                   The due date is then when it's next due.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Cadence, Item, ItemWithSubtasks, MonthWeek, Section, ShoppingCategory } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { allowsSubtasks, CALENDAR_ID, isKind, itemName, needsPriorityOrDue, SECTION_IDS, sectionLabel } from "@/lib/sections";
import { dateInPT, timeInPT, weekday, zonedISO } from "@/lib/dates";
import { isEveryWeekday, WEEKDAYS } from "@/lib/recurrence";
import { send, useDashboard } from "./DashboardContext";
import styles from "./ItemEditor.module.css";

const DAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type FlightForm = {
  airline: string; number: string; from: string; to: string;
  departs: string; arrives: string; confirmation: string;
};

type RepeatChoice = "" | "day" | "weekday" | "week" | "2week" | "month" | "monthDay" | "year" | "custom";
type RepeatUnit = "day" | "week" | "month" | "year" | "perWeek";

type Form = {
  section: Section;
  title: string;
  notes: string;
  priority: "" | "low" | "medium" | "high";
  dueDate: string;

  /** Has a date and time, so it's an appointment. */
  hasTime: boolean;
  /** With hasTime: all day, possibly over several days (saved as startDate / endDate). */
  allDay: boolean;
  apptDate: string;
  apptStart: string;
  apptEnd: string;
  location: string;

  repeatChoice: RepeatChoice;
  repeatEvery: string;
  /** "perWeek" means "N times a week" (only without a time). */
  repeatUnit: RepeatUnit;
  /** With a time, weekly: which days (0 = Sunday). Empty means the first date's day. */
  repeatDays: number[];
  repeatUntil: string;
  /** "Monthly on a set day": which week (1 to 4, or -1 for the last) and weekday. */
  monthWeek: MonthWeek;
  monthWeekday: number;

  startDate: string;
  endDate: string;
  category: ShoppingCategory;
  gift: string;
  gotGift: boolean;
  subtasks: { id?: string; title: string; status: "open" | "done" }[];
  flights: FlightForm[];
};

type Editing = { mode: "edit"; item: ItemWithSubtasks } | { mode: "add"; section: Section };

/** Trips and gifts have their own fields; everything else uses the general form. */
function shapeOf(section: Section): "trip" | "person" | "general" {
  return isKind(section, "trips") ? "trip" : isKind(section, "gifts") ? "person" : "general";
}

// ---------------------------------------------------------------- repeats, both ways

/** A saved appointment repeat as the form's choice. */
function fromRepeat(r: NonNullable<Item["repeat"]>): Partial<Form> {
  const days = r.days ?? [];
  const until = r.until ?? "";
  if (r.monthDay) {
    return { repeatChoice: "monthDay", repeatEvery: String(r.every), repeatUnit: "month", repeatUntil: until, monthWeek: r.monthDay.week, monthWeekday: r.monthDay.day };
  }
  const choice: RepeatChoice =
    isEveryWeekday(r) ? "weekday"
    : days.length ? "custom"
    : r.every === 1 ? r.unit
    : r.every === 2 && r.unit === "week" ? "2week"
    : "custom";
  return { repeatChoice: choice, repeatEvery: String(r.every), repeatUnit: r.unit, repeatDays: days, repeatUntil: r.until ?? "" };
}

/** A saved reminder cadence as the form's choice. */
function fromCadence(c: Cadence): Partial<Form> {
  if (c.kind === "monthDay") return { repeatChoice: "monthDay", monthWeek: c.week, monthWeekday: c.day };
  if (c.kind === "perWeek") return { repeatChoice: "custom", repeatEvery: String(c.times), repeatUnit: "perWeek" };
  const { count, unit } = c;
  if (count === 1 && unit !== "month") return { repeatChoice: unit, repeatEvery: "1", repeatUnit: unit };
  if (count === 1) return { repeatChoice: "month", repeatEvery: "1", repeatUnit: "month" };
  if (count === 2 && unit === "week") return { repeatChoice: "2week", repeatEvery: "2", repeatUnit: "week" };
  if (count === 12 && unit === "month") return { repeatChoice: "year", repeatEvery: "1", repeatUnit: "year" };
  return { repeatChoice: "custom", repeatEvery: String(count), repeatUnit: unit };
}

/** The form's choice as an appointment repeat (with a time), or null. */
function toRepeat(f: Form): Item["repeat"] | null {
  if (!f.repeatChoice) return null;
  const unit = f.repeatUnit === "perWeek" ? "week" : f.repeatUnit;
  const pick: NonNullable<Item["repeat"]> =
    f.repeatChoice === "custom"
      ? { every: Number(f.repeatEvery), unit, ...(unit === "week" && f.repeatDays.length ? { days: f.repeatDays } : {}) }
    : f.repeatChoice === "weekday" ? { every: 1, unit: "week", days: WEEKDAYS }
    : f.repeatChoice === "2week" ? { every: 2, unit: "week" }
    : f.repeatChoice === "monthDay" ? { every: 1, unit: "month", monthDay: { week: f.monthWeek, day: f.monthWeekday } }
    : { every: 1, unit: f.repeatChoice };
  return f.repeatUntil ? { ...pick, until: f.repeatUntil } : pick;
}

/** The form's choice as a reminder cadence (no time), or null. */
function toCadence(f: Form): Cadence | null {
  const n = Number(f.repeatEvery);
  switch (f.repeatChoice) {
    case "": return null;
    case "day": return { kind: "every", count: 1, unit: "day" };
    case "week": return { kind: "every", count: 1, unit: "week" };
    case "2week": return { kind: "every", count: 2, unit: "week" };
    case "month": return { kind: "every", count: 1, unit: "month" };
    case "year": return { kind: "every", count: 12, unit: "month" };
    case "monthDay": return { kind: "monthDay", week: f.monthWeek, day: f.monthWeekday };
    case "weekday": return { kind: "perWeek", times: 5 };
    case "custom":
      if (f.repeatUnit === "perWeek") return { kind: "perWeek", times: n };
      if (f.repeatUnit === "year") return { kind: "every", count: n * 12, unit: "month" };
      return { kind: "every", count: n, unit: f.repeatUnit };
  }
}

// ---------------------------------------------------------------- form in and out

function initialForm(editing: Editing, today: string): Form {
  const section = editing.mode === "add" ? editing.section : editing.item.section;
  const blank: Form = {
    section,
    title: "", notes: "", priority: "", dueDate: "",
    hasTime: section === CALENDAR_ID, allDay: false, apptDate: today, apptStart: "09:00", apptEnd: "", location: "",
    repeatChoice: "", repeatEvery: "1", repeatUnit: "week", repeatDays: [], repeatUntil: "",
    monthWeek: -1, monthWeekday: 0,
    startDate: today, endDate: "",
    category: "groceries", gift: "", gotGift: false, subtasks: [], flights: [],
  };
  if (editing.mode === "add") return blank;

  const i = editing.item;
  // A repeating appointment opened from one of its dates: edit the series.
  const startsAt = i.series?.startsAt ?? i.startsAt;
  const endsAt = i.series ? i.series.endsAt : i.endsAt;
  return {
    ...blank,
    ...(i.repeat ? fromRepeat(i.repeat) : i.cadence ? fromCadence(i.cadence) : {}),
    title: i.title,
    notes: i.notes ?? "",
    priority: i.priority ?? "",
    dueDate: i.dueDate ?? "",
    hasTime: !!startsAt || (shapeOf(i.section) === "general" && !!i.startDate),
    allDay: !startsAt && !!i.startDate,
    apptDate: startsAt ? dateInPT(new Date(startsAt)) : today,
    apptStart: startsAt ? timeInPT(startsAt) : "09:00",
    apptEnd: endsAt ? timeInPT(endsAt) : "",
    location: i.location ?? "",
    startDate: i.startDate ?? today,
    endDate: i.endDate ?? "",
    category: i.category ?? "groceries",
    gift: i.gift ?? "",
    gotGift: isKind(i.section, "gifts") && i.status === "done",
    subtasks: i.subtasks.map((s) => ({ id: s.id, title: s.title, status: s.status })),
    flights: (i.flights ?? []).map((f) => ({
      airline: f.airline ?? "", number: f.number ?? "", from: f.from, to: f.to,
      departs: f.departs, arrives: f.arrives ?? "", confirmation: f.confirmation ?? "",
    })),
  };
}

/** Turn the form into the fields the API expects. null clears a field. */
function toPayload(f: Form): Record<string, unknown> {
  const opt = (v: string) => (v.trim() ? v.trim() : null);
  const cleared = {
    priority: null, dueDate: null, startsAt: null, endsAt: null, startDate: null, endDate: null,
    location: null, cadence: null, category: null, gift: null, repeat: null,
  };
  const base = { ...cleared, section: f.section, title: f.title.trim(), notes: opt(f.notes) };
  const subtasks = allowsSubtasks(f.section) ? { subtasks: f.subtasks.filter((s) => s.title.trim()) } : {};

  const shape = shapeOf(f.section);
  if (shape === "person") return { ...base, gift: opt(f.gift), status: f.gotGift ? "done" : "open" };
  if (shape === "trip") {
    return {
      ...base,
      ...subtasks,
      startDate: f.startDate,
      endDate: opt(f.endDate),
      location: opt(f.location),
      flights: f.flights
        .filter((fl) => Object.values(fl).some((v) => v.trim()))
        .map((fl) => ({
          airline: opt(fl.airline), number: opt(fl.number), from: fl.from.trim(), to: fl.to.trim(),
          departs: fl.departs, arrives: opt(fl.arrives), confirmation: opt(fl.confirmation),
        })),
    };
  }

  const general = {
    ...base,
    ...subtasks,
    priority: f.priority || null,
    dueDate: opt(f.dueDate),
    ...(isKind(f.section, "shopping") ? { category: f.category } : {}),
  };
  if (f.hasTime && f.allDay) {
    return { ...general, startDate: f.startDate, endDate: opt(f.endDate), location: opt(f.location) };
  }
  if (f.hasTime) {
    return {
      ...general,
      startsAt: zonedISO(f.apptDate, f.apptStart),
      endsAt: f.apptEnd ? zonedISO(f.apptDate, f.apptEnd) : null,
      location: opt(f.location),
      repeat: toRepeat(f),
    };
  }
  return { ...general, cadence: toCadence(f) };
}

/** Problems the form can catch before saving. */
function problem(f: Form): string | null {
  if (!f.title.trim()) return "Give it a title.";
  const shape = shapeOf(f.section);

  if (shape === "trip") {
    if (!f.startDate) return "Pick the date the trip starts.";
    if (f.endDate && f.endDate < f.startDate) return "The end date is before the start.";
    for (const [n, fl] of f.flights.entries()) {
      if (!Object.values(fl).some((v) => v.trim())) continue; // an empty flight is ignored
      if (!fl.from.trim() || !fl.to.trim() || !fl.departs) return `Flight ${n + 1} needs From, To and a departure time.`;
      if (fl.arrives && fl.arrives < fl.departs) return `Flight ${n + 1} lands before it leaves.`;
    }
    return null;
  }
  if (shape === "person") return null;

  if (f.section === CALENDAR_ID && !f.hasTime) return "Calendar entries need a date.";
  if (f.hasTime && f.allDay) {
    if (!f.startDate) return "Pick the first day.";
    if (f.endDate && f.endDate < f.startDate) return "The last day is before the first.";
    return null;
  }
  if (needsPriorityOrDue(f.section) && !f.hasTime && !f.repeatChoice && !f.priority && !f.dueDate) {
    return "Give this a priority or a due date, or add a date and time.";
  }
  if (f.hasTime && (!f.apptDate || !f.apptStart)) return "Pick a date and start time.";
  if (f.hasTime && f.apptEnd && f.apptEnd < f.apptStart) return "The end time is before the start.";
  if (f.repeatChoice === "custom") {
    const n = Number(f.repeatEvery);
    if (f.repeatUnit === "perWeek" && (!Number.isInteger(n) || n < 1 || n > 7)) return "Times a week must be from 1 to 7.";
    if (!Number.isInteger(n) || n < 1 || n > 365) return "Repeat every must be a whole number from 1 to 365.";
  }
  if (f.hasTime && f.repeatChoice && f.repeatUntil && f.repeatUntil < f.apptDate) {
    return "The repeat end date is before the first date.";
  }
  return null;
}

// ---------------------------------------------------------------- the window

type Props = { editing: Editing; today: string; onClose: () => void };

export function ItemEditor({ editing, today, onClose }: Props) {
  const router = useRouter();
  const { postpone, showToast } = useDashboard();
  const dialog = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<Form>(() => initialForm(editing, today));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isEdit = editing.mode === "edit";
  const item = isEdit ? editing.item : null;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    const issue = problem(form);
    if (issue) return setError(issue);
    setBusy(true);
    setError(null);
    try {
      if (item) await send(`/api/items/${item.id}`, "PATCH", toPayload(form));
      else await send("/api/items", "POST", toPayload(form));
      router.refresh();
      showToast(item ? "Saved" : `Added "${form.title.trim()}"`);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!item || !window.confirm(`Delete "${item.title}"? This can't be undone.`)) return;
    setBusy(true);
    try {
      await send(`/api/items/${item.id}`, "DELETE");
      router.refresh();
      showToast(`Deleted "${item.title}"`);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function moveToTomorrow() {
    if (!item) return;
    setBusy(true);
    if (await postpone(item)) onClose();
    else setBusy(false);
  }

  const shape = shapeOf(form.section);
  const general = shape === "general";
  const canPostpone =
    item && item.status === "open" && !item.startsAt && !item.startDate && !isKind(item.section, "gifts");
  const showSubtasks = allowsSubtasks(form.section);
  const repeatsWithoutTime = general && !form.hasTime && !!form.repeatChoice;
  const titleLabel = shape === "person" ? "Name" : shape === "trip" ? "Trip" : "Title";

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      aria-labelledby="editor-title"
    >
      <form onSubmit={save} className={styles.form} style={{ borderTopColor: `var(--${form.section}-bg)` }}>
        <h2 id="editor-title" className={styles.heading}>
          {isEdit ? `Edit ${itemName(form.section)}` : `Add to ${sectionLabel(form.section).toLowerCase()}`}
        </h2>

        {!isEdit && (
          <Field label="Section">
            <select
              value={form.section}
              onChange={(e) => {
                const section = e.target.value as Section;
                setForm((f) => ({ ...f, section, hasTime: section === CALENDAR_ID ? true : f.hasTime }));
              }}
            >
              {SECTION_IDS.map((s) => <option key={s} value={s}>{sectionLabel(s)}</option>)}
            </select>
          </Field>
        )}

        <Field label={titleLabel}>
          <input value={form.title} onChange={(e) => set("title", e.target.value)} required maxLength={200} autoFocus={!isEdit} />
        </Field>

        {general && (
          <div className={styles.row}>
            <Field label="Priority (optional)">
              <select value={form.priority} onChange={(e) => set("priority", e.target.value as Form["priority"])}>
                <option value="">None</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </Field>
            <Field label={repeatsWithoutTime ? "Next due (optional)" : "Due date (optional)"}>
              <input type="date" value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
            </Field>
          </div>
        )}

        {general && isKind(form.section, "shopping") && (
          <Field label="Category">
            <select value={form.category} onChange={(e) => set("category", e.target.value as ShoppingCategory)}>
              {(Object.keys(CATEGORY_LABELS) as ShoppingCategory[]).map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </Field>
        )}

        {general && !form.hasTime && (
          <button type="button" className={styles.linkButton} onClick={() => set("hasTime", true)}>
            + Add a date (a time, or several days)
          </button>
        )}

        {general && form.hasTime && (
          <fieldset className={styles.fieldset}>
            <legend>{form.allDay ? "Dates" : "Date and time"}</legend>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={form.allDay}
                onChange={(e) => {
                  const allDay = e.target.checked;
                  // Carry the date across, so switching back and forth keeps it.
                  setForm((f) => (allDay ? { ...f, allDay, repeatChoice: "", startDate: f.apptDate || f.startDate } : { ...f, allDay, apptDate: f.startDate || f.apptDate }));
                }}
              />
              All day, or several days
            </label>
            {form.allDay ? (
              <div className={styles.row}>
                <Field label="First day">
                  <input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} required />
                </Field>
                <Field label="Last day (optional)">
                  <input type="date" value={form.endDate} min={form.startDate} onChange={(e) => set("endDate", e.target.value)} />
                </Field>
              </div>
            ) : (
              <>
                <Field label="Date">
                  <input type="date" value={form.apptDate} onChange={(e) => set("apptDate", e.target.value)} required />
                </Field>
                <div className={styles.row}>
                  <Field label="Starts">
                    <input type="time" value={form.apptStart} onChange={(e) => set("apptStart", e.target.value)} required />
                  </Field>
                  <Field label="Ends (optional)">
                    <input type="time" value={form.apptEnd} onChange={(e) => set("apptEnd", e.target.value)} />
                  </Field>
                </div>
              </>
            )}
            <Field label="Location (optional)">
              <input value={form.location} onChange={(e) => set("location", e.target.value)} maxLength={200} />
            </Field>
            {form.section !== CALENDAR_ID && (
              <button type="button" className={styles.linkButton} onClick={() => set("hasTime", false)}>
                Remove the date
              </button>
            )}
          </fieldset>
        )}

        {general && !(form.hasTime && form.allDay) && (
          <Field label="Repeats">
            <select
              value={form.repeatChoice}
              onChange={(e) => {
                const choice = e.target.value as RepeatChoice;
                // Start "monthly on a set day" from the appointment's own weekday.
                if (choice === "monthDay" && form.repeatChoice !== "monthDay" && form.hasTime && form.apptDate) {
                  setForm((f) => ({ ...f, repeatChoice: choice, monthWeekday: weekday(f.apptDate) }));
                } else set("repeatChoice", choice);
              }}
            >
              <option value="">Does not repeat</option>
              <option value="day">Every day</option>
              {(form.hasTime || form.repeatChoice === "weekday") && <option value="weekday">Every weekday (Mon to Fri)</option>}
              <option value="week">Every week</option>
              <option value="2week">Every 2 weeks</option>
              <option value="month">Every month</option>
              <option value="monthDay">Monthly on a set day (like the last Sunday)</option>
              <option value="year">Every year</option>
              <option value="custom">Custom…</option>
            </select>
          </Field>
        )}

        {general && form.repeatChoice === "monthDay" && (
          <div className={styles.row}>
            <Field label="Which">
              <select value={form.monthWeek} onChange={(e) => set("monthWeek", Number(e.target.value) as MonthWeek)}>
                <option value={1}>First</option>
                <option value={2}>Second</option>
                <option value={3}>Third</option>
                <option value={4}>Fourth</option>
                <option value={-1}>Last</option>
              </select>
            </Field>
            <Field label="Day">
              <select value={form.monthWeekday} onChange={(e) => set("monthWeekday", Number(e.target.value))}>
                {DAY_LABELS.map((d, n) => <option key={d} value={n}>{d}</option>)}
              </select>
            </Field>
          </div>
        )}

        {general && form.repeatChoice === "custom" && (
          <div className={styles.row}>
            <Field label={form.repeatUnit === "perWeek" ? "How many" : "Every"}>
              <input
                type="number"
                min={1}
                max={form.repeatUnit === "perWeek" ? 7 : 365}
                value={form.repeatEvery}
                onChange={(e) => set("repeatEvery", e.target.value)}
                required
              />
            </Field>
            <Field label="Unit">
              <select value={form.repeatUnit} onChange={(e) => set("repeatUnit", e.target.value as RepeatUnit)}>
                <option value="day">Days</option>
                <option value="week">Weeks</option>
                <option value="month">Months</option>
                <option value="year">Years</option>
                {!form.hasTime && <option value="perWeek">Times a week</option>}
              </select>
            </Field>
          </div>
        )}

        {general && form.hasTime && form.repeatChoice === "custom" && form.repeatUnit === "week" && (
          <fieldset className={styles.fieldset}>
            <legend>On these days</legend>
            <div className={styles.days} role="group" aria-label="Repeat on">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = form.repeatDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    aria-label={DAY_LABELS[d]}
                    className={on ? styles.dayOn : styles.dayOff}
                    onClick={() =>
                      set("repeatDays", on ? form.repeatDays.filter((x) => x !== d) : [...form.repeatDays, d].sort((a, b) => a - b))
                    }
                  >
                    {DAY_LABELS[d].slice(0, 2)}
                  </button>
                );
              })}
            </div>
            {!form.repeatDays.length && <p className={styles.hint}>None picked: repeats on the first date&apos;s day.</p>}
          </fieldset>
        )}

        {general && form.hasTime && form.repeatChoice && (
          <Field label="Until (optional)">
            <input type="date" value={form.repeatUntil} min={form.apptDate} onChange={(e) => set("repeatUntil", e.target.value)} />
          </Field>
        )}

        {general && form.hasTime && form.repeatChoice && (
          <p className={styles.hint}>
            Repeats from the date above.{isEdit && item?.repeat ? " Changes apply to every date in this series." : ""}
          </p>
        )}
        {repeatsWithoutTime && form.repeatChoice === "monthDay" && (
          <p className={styles.hint}>
            Shows up on that day each month. Tick it off and it comes back next month.
          </p>
        )}
        {repeatsWithoutTime && form.repeatChoice !== "monthDay" && (
          <p className={styles.hint}>
            A reminder that comes round again. Next due is when it first shows up (leave it empty for today).
            After you tick it off, it comes back on this schedule.
          </p>
        )}

        {shape === "trip" && (
          <>
            <div className={styles.row}>
              <Field label="Leaving">
                <input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} required />
              </Field>
              <Field label="Back">
                <input type="date" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} />
              </Field>
            </div>
            <Field label="Where">
              <input value={form.location} onChange={(e) => set("location", e.target.value)} maxLength={200} />
            </Field>
            <Flights form={form} set={set} />
          </>
        )}

        {shape === "person" && (
          <>
            <Field label="Gift">
              <input value={form.gift} onChange={(e) => set("gift", e.target.value)} maxLength={200} placeholder="What you got or plan to get" />
            </Field>
            <label className={styles.checkRow}>
              <input type="checkbox" checked={form.gotGift} onChange={(e) => set("gotGift", e.target.checked)} />
              I have their gift
            </label>
          </>
        )}

        {showSubtasks && (
          <fieldset className={styles.fieldset}>
            <legend>{shape === "trip" ? "To-dos for this trip" : "Subtasks"}</legend>
            {repeatsWithoutTime && (
              <p className={styles.hint}>These start fresh each time it comes due. Ticking them all marks it done.</p>
            )}
            {form.subtasks.map((s, n) => (
              <div key={s.id ?? `new-${n}`} className={styles.subtask}>
                <input
                  value={s.title}
                  aria-label={`Subtask ${n + 1}`}
                  onChange={(e) => set("subtasks", form.subtasks.map((x, m) => (m === n ? { ...x, title: e.target.value } : x)))}
                />
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={`Remove subtask ${s.title || n + 1}`}
                  onClick={() => set("subtasks", form.subtasks.filter((_, m) => m !== n))}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => set("subtasks", [...form.subtasks, { title: "", status: "open" }])}
            >
              + Add {shape === "trip" ? "a to-do" : "a subtask"}
            </button>
          </fieldset>
        )}

        <Field label="Notes (optional)">
          <textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} maxLength={2000} />
        </Field>

        {error && <p role="alert" className={styles.error}>{error}</p>}

        <div className={styles.actions}>
          {isEdit && (
            <button type="button" className={styles.danger} onClick={remove} disabled={busy}>Delete</button>
          )}
          {canPostpone && (
            <button type="button" className={styles.secondary} onClick={moveToTomorrow} disabled={busy}>
              Move to tomorrow
            </button>
          )}
          <span className={styles.spacer} />
          <button type="button" className={styles.secondary} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className={styles.primary} disabled={busy}>{isEdit ? "Save" : "Add"}</button>
        </div>
      </form>
    </dialog>
  );
}

/** The flights part of the trip form. */
function Flights({ form, set }: { form: Form; set: <K extends keyof Form>(key: K, value: Form[K]) => void }) {
  return (
    <fieldset className={styles.fieldset}>
      <legend>Flights</legend>
      {form.flights.map((fl, n) => {
        const update = (key: keyof FlightForm, value: string) =>
          set("flights", form.flights.map((x, m) => (m === n ? { ...x, [key]: value } : x)));
        return (
          <div key={n} className={styles.flightCard}>
            <div className={styles.flightHead}>
              <strong>Flight {n + 1}</strong>
              <button
                type="button"
                className={styles.iconButton}
                aria-label={`Remove flight ${n + 1}`}
                onClick={() => set("flights", form.flights.filter((_, m) => m !== n))}
              >
                ×
              </button>
            </div>
            <div className={styles.row}>
              <Field label="Airline">
                <input value={fl.airline} onChange={(e) => update("airline", e.target.value)} maxLength={60} placeholder="e.g. Alaska" />
              </Field>
              <Field label="Flight number">
                <input value={fl.number} onChange={(e) => update("number", e.target.value)} maxLength={60} placeholder="e.g. AS 123" />
              </Field>
            </div>
            <div className={styles.row}>
              <Field label="From">
                <input value={fl.from} onChange={(e) => update("from", e.target.value)} maxLength={60} placeholder="e.g. SFO" />
              </Field>
              <Field label="To">
                <input value={fl.to} onChange={(e) => update("to", e.target.value)} maxLength={60} placeholder="e.g. PDX" />
              </Field>
            </div>
            <div className={styles.row}>
              <Field label="Departs (local time)">
                <input type="datetime-local" value={fl.departs} onChange={(e) => update("departs", e.target.value)} />
              </Field>
              <Field label="Arrives (local time)">
                <input type="datetime-local" value={fl.arrives} min={fl.departs} onChange={(e) => update("arrives", e.target.value)} />
              </Field>
            </div>
            <Field label="Confirmation code (optional)">
              <input value={fl.confirmation} onChange={(e) => update("confirmation", e.target.value)} maxLength={60} />
            </Field>
          </div>
        );
      })}
      <button
        type="button"
        className={styles.linkButton}
        onClick={() =>
          set("flights", [
            ...form.flights,
            { airline: "", number: "", from: "", to: "", departs: form.startDate ? `${form.startDate}T09:00` : "", arrives: "", confirmation: "" },
          ])
        }
      >
        + Add a flight
      </button>
    </fieldset>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
    </label>
  );
}
