"use client";

// The hour-by-hour grid on the calendar page, for Day (one column) and Week
// (seven columns). Trips sit in an "All day" row on top. Appointments are
// blocks placed by their start and end time; ones that overlap sit side by
// side. Tapping a block opens it for editing.

import { useEffect, useState } from "react";
import { formatWeekday, timeInPT, TIME_ZONE } from "@/lib/dates";
import { dayShade, eventColors, type CalendarEvent, type DayMarks } from "@/lib/calendarEvents";
import { useDashboard } from "./DashboardContext";
import styles from "./TimeGrid.module.css";

const HOUR_PX = 52;
const DEFAULT_MINUTES = 60; // appointments without an end time

type Placed = CalendarEvent & { start: number; end: number; lane: number; lanes: number };

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Start and end in minutes after midnight (your time zone). */
function span(e: CalendarEvent): { start: number; end: number } {
  const start = minutes(timeInPT(e.item!.startsAt!));
  const end = e.item?.endsAt ? minutes(timeInPT(e.item.endsAt)) : 0;
  return { start, end: end > start ? end : Math.min(start + DEFAULT_MINUTES, 24 * 60) };
}

/** Give overlapping appointments their own lane, so they sit side by side. */
function placeAll(events: CalendarEvent[]): Placed[] {
  const sorted = events.map((e) => ({ ...e, ...span(e) })).sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let group: Placed[] = [];
  let laneEnds: number[] = [];
  let groupEnd = 0;
  const finish = () => {
    for (const p of group) p.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const e of sorted) {
    if (e.start >= groupEnd) finish();
    let lane = laneEnds.findIndex((end) => end <= e.start);
    if (lane < 0) lane = laneEnds.push(e.end) - 1;
    else laneEnds[lane] = e.end;
    const placed = { ...e, lane, lanes: 1 };
    group.push(placed);
    out.push(placed);
    groupEnd = Math.max(groupEnd, e.end);
  }
  finish();
  return out;
}

function hourLabel(h: number): string {
  if (h === 0 || h === 24) return "12 AM";
  if (h === 12) return "12 PM";
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

/** Minutes after midnight right now, in your time zone. Worked out after loading, so server and phone agree. */
function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const read = () =>
      setNow(
        minutes(
          new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()),
        ),
      );
    read();
    const timer = setInterval(read, 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

type Props = {
  days: string[];
  events: CalendarEvent[];
  today: string;
  /** Days away on a trip and holidays, shaded. */
  marks: DayMarks;
  /** Week view: tapping a day's heading opens that day. */
  onPickDay?: (date: string) => void;
};

export function TimeGrid({ days, events, today, marks, onPickDay }: Props) {
  const shade = (date: string) => dayShade(marks, date, styles.away, styles.holiday);
  const { openEdit } = useDashboard();
  const now = useNow();
  const allDay = (date: string) => events.filter((e) => e.date === date && !e.time);
  const timed = days.map((date) => placeAll(events.filter((e) => e.date === date && e.time)));

  // Show 7am to 9pm, stretched to fit anything earlier or later.
  const all = timed.flat();
  const firstHour = Math.min(7, ...all.map((e) => Math.floor(e.start / 60)));
  const lastHour = Math.max(21, ...all.map((e) => Math.ceil(e.end / 60)));
  const hours = Array.from({ length: lastHour - firstHour }, (_, n) => firstHour + n);
  const top = (m: number) => ((m - firstHour * 60) / 60) * HOUR_PX;
  const hasAllDay = days.some((d) => allDay(d).length > 0);
  const columns = { gridTemplateColumns: `52px repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <div className={styles.grid}>
      {days.length > 1 && (
        <div className={styles.row} style={columns}>
          <span />
          {days.map((date) => (
            <button
              key={date}
              type="button"
              className={`${date === today ? styles.dayHeadToday : styles.dayHead} ${shade(date)}`}
              onClick={() => onPickDay?.(date)}
              aria-label={`Open ${formatWeekday(date)} ${Number(date.slice(8))}`}
            >
              <span className={styles.dayName}>{formatWeekday(date)}</span>
              <span className={styles.dayNum}>{Number(date.slice(8))}</span>
            </button>
          ))}
        </div>
      )}

      {hasAllDay && (
        <div className={`${styles.row} ${styles.allDayRow}`} style={columns}>
          <span className={styles.allDayLabel}>All day</span>
          {days.map((date) => (
            <div key={date} className={`${styles.allDayCell} ${shade(date)}`}>
              {allDay(date).map((e) => {
                const item = e.item;
                return item ? (
                  <button
                    key={e.id}
                    type="button"
                    className={styles.allDayEvent}
                    style={eventColors(e)}
                    onClick={() => openEdit(item)}
                    aria-label={`Edit ${e.title}, all day`}
                  >
                    {e.title}
                  </button>
                ) : (
                  <span key={e.id} className={styles.allDayEvent} style={eventColors(e)}>{e.title}</span>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <div className={styles.body} style={{ ...columns, height: hours.length * HOUR_PX }}>
        <div className={styles.hours} aria-hidden>
          {hours.map((h) => (
            <span key={h} className={styles.hour} style={{ top: top(h * 60) }}>
              {hourLabel(h)}
            </span>
          ))}
        </div>
        {days.map((date, n) => (
          <div
            key={date}
            className={`${date === today ? styles.columnToday : styles.column} ${shade(date)}`}
            style={{ backgroundSize: `100% ${HOUR_PX}px` }}
          >
            {date === today && now !== null && now >= firstHour * 60 && now <= lastHour * 60 && (
              <span className={styles.now} style={{ top: top(now) }} aria-hidden />
            )}
            {timed[n].map((e) => (
              <button
                key={`${e.id}-${e.start}`}
                type="button"
                className={styles.event}
                style={{
                  top: top(e.start) + 1,
                  height: Math.max(((e.end - e.start) / 60) * HOUR_PX - 2, 24),
                  left: `calc(${(e.lane / e.lanes) * 100}% + 1px)`,
                  width: `calc(${100 / e.lanes}% - 2px)`,
                  ...eventColors(e),
                }}
                onClick={() => openEdit(e.item!)}
                aria-label={`Edit ${e.title}, ${e.time}`}
              >
                <span className={styles.eventTitle}>{e.title}</span>
                <span className={styles.eventTime}>{e.time}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
