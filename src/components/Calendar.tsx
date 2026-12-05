"use client";

// The calendar: switch between Month, Week and Day. It shows appointments
// from every section (wedding tastings, self care appointments...), trips
// and multi-day events across each day they cover, each in its section's
// pastel color, and holidays in red. Days away on a trip are shaded blue
// and holidays are shaded red.
// On the home page it's a compact list; on the calendar page (`full`), Week
// and Day become an hour-by-hour grid and the month grid is roomier.

import { useState } from "react";
import {
  addDays, addMonths, formatLongDate, formatMonth, formatShortDate, formatWeekday, startOfWeek,
} from "@/lib/dates";
import { dayMarks, dayShade, eventColors, type CalendarEvent, type DayMarks } from "@/lib/calendarEvents";
import { useDashboard } from "./DashboardContext";
import { TimeGrid } from "./TimeGrid";
import styles from "./Calendar.module.css";

export type { CalendarEvent };

type View = "month" | "week" | "day";
const VIEWS: { id: View; label: string }[] = [
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "day", label: "Day" },
];

type Props = { events: CalendarEvent[]; today: string; full?: boolean };

export function Calendar({ events, today, full = false }: Props) {
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);

  const on = (date: string) => events.filter((e) => e.date === date);
  const marks = dayMarks(events);

  function step(direction: 1 | -1) {
    if (view === "month") setAnchor(addMonths(anchor.slice(0, 8) + "01", direction));
    else setAnchor(addDays(anchor, view === "week" ? 7 * direction : direction));
  }

  const weekStart = startOfWeek(anchor);
  const title =
    view === "month" ? formatMonth(anchor)
    : view === "week" ? `${formatShortDate(weekStart)} to ${formatShortDate(addDays(weekStart, 6))}`
    : formatLongDate(anchor);

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.views} role="group" aria-label="Calendar view">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={view === v.id ? styles.viewOn : styles.view}
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className={styles.nav}>
          <button type="button" className={styles.arrow} onClick={() => step(-1)} aria-label={`Previous ${view}`}>‹</button>
          <button type="button" className={styles.todayBtn} onClick={() => setAnchor(today)}>Today</button>
          <button type="button" className={styles.arrow} onClick={() => step(1)} aria-label={`Next ${view}`}>›</button>
        </div>
      </div>

      {full && (
        <p className={styles.legend}>
          <span><span className={styles.swatchAway} aria-hidden /> Away on a trip</span>
          <span><span className={styles.swatchHoliday} aria-hidden /> Holiday</span>
        </p>
      )}

      <h3 className={styles.title} aria-live="polite">{title}</h3>

      {view === "month" && (
        <MonthGrid anchor={anchor} today={today} on={on} marks={marks} full={full} onPick={(d) => { setAnchor(d); setView("day"); }} />
      )}

      {view === "week" && full && (
        <TimeGrid
          days={Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))}
          events={events}
          today={today}
          marks={marks}
          onPickDay={(d) => { setAnchor(d); setView("day"); }}
        />
      )}

      {view === "day" && full && <TimeGrid days={[anchor]} events={events} today={today} marks={marks} />}

      {view === "week" && !full && (
        <ol className={styles.week}>
          {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((date) => (
            <li
              key={date}
              className={[date === today ? styles.weekDayToday : styles.weekDay, dayShade(marks, date, styles.away, styles.holiday)].join(" ")}
            >
              <span className={styles.weekDate}>
                {formatWeekday(date)} <strong>{Number(date.slice(8))}</strong>
              </span>
              <EventList events={on(date)} empty="" />
            </li>
          ))}
        </ol>
      )}

      {view === "day" && !full && <EventList events={on(anchor)} empty="Nothing on the calendar." />}
    </div>
  );
}

function EventList({ events, empty }: { events: CalendarEvent[]; empty: string }) {
  const { openEdit } = useDashboard();
  if (events.length === 0) return empty ? <p className={styles.empty}>{empty}</p> : null;
  return (
    <ul className={styles.events}>
      {events.map((e) => {
        const item = e.item;
        const label = (
          <>
            <span className={styles.eventTime}>{item ? (e.time ?? "All day") : "Holiday"}</span>
            <span className={styles.eventTitle}>{e.title}</span>
          </>
        );
        return (
          <li key={`${e.id}-${e.date}`}>
            {item ? (
              <button
                type="button"
                className={styles.event}
                style={eventColors(e)}
                onClick={() => openEdit(item)}
                aria-label={`Edit ${e.title}, ${e.time ?? "all day"}`}
              >
                {label}
              </button>
            ) : (
              <span className={styles.event} style={eventColors(e)}>{label}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function MonthGrid({ anchor, today, on, marks, full, onPick }: {
  anchor: string;
  today: string;
  marks: DayMarks;
  full: boolean;
  on: (date: string) => CalendarEvent[];
  onPick: (date: string) => void;
}) {
  const first = anchor.slice(0, 8) + "01";
  const gridStart = startOfWeek(first);
  const nextMonth = addMonths(first, 1);
  const shown = full ? 4 : 3; // events listed in a day's box before "+2"
  const days: string[] = [];
  for (let d = gridStart; d < nextMonth || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);

  return (
    <div className={full ? `${styles.month} ${styles.monthFull}` : styles.month}>
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
        <span key={d} className={styles.monthHead} aria-hidden>{d}</span>
      ))}
      {days.map((date) => {
        const inMonth = date.slice(0, 7) === first.slice(0, 7);
        const list = on(date);
        return (
          <button
            key={date}
            type="button"
            className={[styles.cell, !inMonth && styles.cellOther, date === today && styles.cellToday, dayShade(marks, date, styles.away, styles.holiday)].filter(Boolean).join(" ")}
            onClick={() => onPick(date)}
            aria-label={[
              formatLongDate(date),
              marks.away.has(date) && "away",
              ...list.filter((e) => !e.item).map((e) => e.title),
              list.some((e) => e.item) ? `${list.filter((e) => e.item).length} events` : "no events",
            ].filter(Boolean).join(", ")}
          >
            <span className={styles.cellNum}>{Number(date.slice(8))}</span>
            {list.slice(0, shown).map((e) => (
              <span
                key={e.id}
                className={styles.chip}
                style={eventColors(e)}
              >
                <span className={styles.chipText}>{e.title}</span>
              </span>
            ))}
            {list.length > shown && <span className={styles.more}>+{list.length - shown}</span>}
          </button>
        );
      })}
    </div>
  );
}
