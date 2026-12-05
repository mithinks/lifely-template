"use client";

// One item in a list: a checkbox (or a color marker for appointments and
// trips), the title, small details, and for a big task a dropdown that
// reveals its subtasks. It still counts as one task.

import { useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Item, ItemWithSubtasks, Section } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { isKind, PRIMARY_TASKS_ID, sectionLabel } from "@/lib/sections";
import { describeCadence, doneOn, doneThisWeek, isDueToday, isSubtaskDone, nextDue } from "@/lib/cadence";
import { formatShortDate, formatTime, formatWeekday, dateInPT, relativeDays } from "@/lib/dates";
import { useDashboard } from "./DashboardContext";
import { describeRepeat } from "@/lib/recurrence";
import { flightName, flightRoute, formatLocal, formatLocalTime } from "@/lib/flights";
import styles from "./ItemRow.module.css";

type Props = {
  item: ItemWithSubtasks;
  today: string;
  /** Show which section it came from (used in Today). */
  showSection?: boolean;
  /** Word for the subtasks button, e.g. "to-dos" for trips. */
  subtaskNoun?: string;
};

/** Pastel fill and ink for a section, from the theme. */
export function sectionColors(section: Section) {
  return { background: `var(--${section}-bg)`, color: `var(--${section}-ink)` };
}

export function ItemRow({ item, today, showSection = false, subtaskNoun = "subtasks" }: Props) {
  const [open, setOpen] = useState(false);
  const { openEdit } = useDashboard();
  const doneCount = item.subtasks.filter((s) => isSubtaskDone(s, item, today)).length;
  const listId = `subtasks-${item.id}`;
  const tickable = !item.startsAt && !item.startDate;
  const canPostpone = tickable && !isKind(item.section, "gifts") && !isDone(item, today);

  return (
    <li className={styles.row}>
      <SwipeToPostpone item={item} enabled={canPostpone}>
      <div className={styles.main}>
        {tickable ? (
          <Check item={item} today={today} />
        ) : (
          <span className={styles.marker} style={sectionColors(item.section)} aria-hidden />
        )}
        <div className={styles.body}>
          <button
            type="button"
            className={`${styles.titleButton} ${isDone(item, today) ? styles.titleDone : styles.title}`}
            onClick={() => openEdit(item)}
            aria-label={`Edit ${item.title}`}
          >
            {item.title}
          </button>
          <Details item={item} today={today} showSection={showSection} />
        </div>
        {item.subtasks.length > 0 && (
          <button
            type="button"
            className={styles.expand}
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen(!open)}
            aria-label={`${open ? "Hide" : "Show"} ${subtaskNoun} for ${item.title}, ${doneCount} of ${item.subtasks.length} done`}
          >
            {doneCount}/{item.subtasks.length}
            <span className={open ? styles.chevronOpen : styles.chevron} aria-hidden>▾</span>
          </button>
        )}
      </div>
      </SwipeToPostpone>

      {open && (
        <ul id={listId} className={styles.subtasks}>
          {item.subtasks.map((sub) => (
            <li key={sub.id} className={styles.subtask}>
              <Check item={sub} today={today} parent={item} />
              <span className={isSubtaskDone(sub, item, today) ? styles.titleDone : styles.title}>{sub.title}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * On a touch screen, drag the row left past the line to move it to tomorrow.
 * Vertical scrolling still works because the browser keeps handling up and
 * down (touch-action: pan-y). Without touch, use "Move to tomorrow" in the
 * edit window instead.
 */
function SwipeToPostpone({ item, enabled, children }: { item: Item; enabled: boolean; children: ReactNode }) {
  const { postpone } = useDashboard();
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);
  const justSwiped = useRef(false);
  const THRESHOLD = 90;

  if (!enabled) return <>{children}</>;

  function reset() {
    start.current = null;
    setDragging(false);
    setDx(0);
  }

  return (
    <div className={styles.swipe}>
      <div className={dx <= -THRESHOLD ? styles.swipeHintReady : styles.swipeHint} aria-hidden>
        Tomorrow →
      </div>
      <div
        className={styles.swipeLayer}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dragging ? "none" : undefined }}
        onPointerDown={(e) => {
          if (e.pointerType !== "touch") return;
          start.current = { x: e.clientX, y: e.clientY, horizontal: null };
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const mx = e.clientX - s.x;
          const my = e.clientY - s.y;
          if (s.horizontal === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
            s.horizontal = Math.abs(mx) > Math.abs(my);
            if (s.horizontal) {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragging(true);
            }
          }
          if (s.horizontal) setDx(Math.max(Math.min(mx, 0), -160));
        }}
        onPointerUp={async () => {
          const s = start.current;
          start.current = null;
          setDragging(false);
          if (!s?.horizontal) return setDx(0);
          justSwiped.current = true;
          if (dx > -THRESHOLD) return setDx(0);
          setDx(-480); // slide it away
          await postpone(item);
          setDx(0);
        }}
        onPointerCancel={reset}
        onClickCapture={(e) => {
          // A swipe should not also count as a tap on the title or checkbox.
          if (justSwiped.current) {
            e.preventDefault();
            e.stopPropagation();
            justSwiped.current = false;
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}

function isDone(item: Item, today: string): boolean {
  return item.cadence ? doneOn(item, today) : item.status === "done";
}

function Check({ item, today, parent }: { item: Item; today: string; parent?: Item }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const savedDone = parent ? isSubtaskDone(item, parent, today) : isDone(item, today);
  // Show the tick straight away; it falls back if saving fails.
  const [done, setDone] = useOptimistic(savedDone);

  function toggle() {
    setError(null);
    startTransition(async () => {
      setDone(!savedDone);
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle" }),
      });
      if (!res.ok) {
        setError("Could not save. Try again.");
        return;
      }
      router.refresh();
    });
  }

  const verb = isKind(item.section, "gifts") ? "gift bought" : "done";
  return (
    <>
      <input
        type="checkbox"
        className={styles.check}
        checked={done}
        disabled={pending}
        onChange={toggle}
        aria-label={`${done ? `Mark not ${verb}` : `Mark ${verb}`}: ${item.title}`}
      />
      {error && <span role="alert" className={styles.error}>{error}</span>}
    </>
  );
}

function Details({ item, today, showSection }: { item: Item; today: string; showSection: boolean }) {
  const bits: ReactNode[] = [];

  if (item.startsAt) {
    const day = dateInPT(new Date(item.startsAt));
    const when = day === today ? "" : `${formatWeekday(day)}, ${formatShortDate(day)}, `;
    bits.push(
      <span key="time">
        {when}
        {formatTime(item.startsAt)}
        {item.endsAt && ` to ${formatTime(item.endsAt)}`}
      </span>,
    );
  }
  if (item.startDate) {
    const end = item.endDate && item.endDate !== item.startDate ? ` to ${formatShortDate(item.endDate)}` : "";
    const soon = item.startDate <= today ? "happening now" : `starts ${relativeDays(today, item.startDate)}`;
    bits.push(<span key="trip">{formatShortDate(item.startDate)}{end}, {soon}</span>);
  }
  if (item.repeat) bits.push(<span key="repeat">{describeRepeat(item.repeat)}</span>);
  if (item.location) bits.push(<span key="loc">{item.location}</span>);

  // A repeating reminder's due date shows as "Next ..." in its repeat status instead.
  if (item.dueDate && item.status === "open" && !item.cadence) {
    const overdue = item.dueDate < today;
    bits.push(
      <span key="due" className={overdue ? styles.overdue : undefined}>
        {overdue ? `Overdue, was due ${formatShortDate(item.dueDate)}` : `Due ${relativeDays(today, item.dueDate)}`}
      </span>,
    );
  }

  if (item.cadence) {
    bits.push(<span key="cad">{describeCadence(item.cadence)}</span>);
    bits.push(<span key="cadstatus">{cadenceStatus(item, today)}</span>);
  }

  if (isKind(item.section, "gifts")) {
    bits.push(<span key="gift">{item.gift ? `Gift: ${item.gift}` : "Still need a gift"}</span>);
  }
  if (item.notes) bits.push(<span key="notes">{item.notes}</span>);
  if (item.snoozedUntil && item.snoozedUntil > today) {
    bits.push(<span key="snooze" className={styles.snoozed}>Postponed to {relativeDays(today, item.snoozedUntil)}</span>);
  }

  return (
    <div className={styles.details}>
      {item.priority && item.status === "open" && (
        <span className={styles[`priority_${item.priority}`]}>{item.priority}</span>
      )}
      {showSection && item.section !== PRIMARY_TASKS_ID && (
        <span className={styles.pill} style={sectionColors(item.section)}>
          {sectionLabel(item.section)}
        </span>
      )}
      {item.category && (
        <span className={styles.pill} style={sectionColors(item.section)}>
          {CATEGORY_LABELS[item.category]}
        </span>
      )}
      {bits}
      {item.flights?.length ? (
        <ul className={styles.flights} aria-label={`Flights for ${item.title}`}>
          {item.flights.map((f, n) => (
            <li key={n} className={styles.flight}>
              <span aria-hidden>✈</span>
              <span>
                <strong>{flightName(f)}</strong> {flightRoute(f)}, {formatLocal(f.departs)}
                {f.arrives && `, lands ${f.arrives.slice(0, 10) === f.departs.slice(0, 10) ? formatLocalTime(f.arrives) : formatLocal(f.arrives)}`}
                {f.confirmation && `. Confirmation ${f.confirmation}`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function cadenceStatus(item: Item, today: string): string {
  const c = item.cadence!;
  if (item.dueDate && item.dueDate > today && !doneOn(item, today)) return `Next ${relativeDays(today, item.dueDate)}`;
  if (c.kind === "perWeek") return `${doneThisWeek(item, today)} of ${c.times} this week`;
  if (doneOn(item, today)) return "Done today";
  const due = nextDue(item, today);
  if (due < today) return `Overdue since ${formatShortDate(due)}`;
  if (isDueToday(item, today)) return "Due today";
  return `Next ${relativeDays(today, due)}`;
}
