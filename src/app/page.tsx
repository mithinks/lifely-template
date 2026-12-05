// The dashboard: Today at the top, then the Calendar and your categories
// (from src/config/lifely.ts) as cards that open out when tapped. This is a
// server component, so it reads the store directly; ticking an item calls
// the API and refreshes the page.

import { Suspense } from "react";
import { connection } from "next/server";
import type { Item, ItemWithSubtasks } from "@/lib/types";
import { getStore, storeName, storeProblem } from "@/lib/store";
import { loginRequired, pageAllowed } from "@/lib/session";
import { redirect } from "next/navigation";
import { SignOut } from "@/components/SignOut";
import { buildToday, withSubtasks } from "@/lib/today";
import { rankItems } from "@/lib/rank";
import { isDueToday, nextDue, doneOn, doneThisWeek } from "@/lib/cadence";
import { dateInPT, formatLongDate, relativeDays, todayPT, TIME_ZONE } from "@/lib/dates";
import { atOccurrence, nextOccurrence } from "@/lib/recurrence";
import { ItemList } from "@/components/ItemList";
import { SectionCard } from "@/components/SectionCard";
import { Calendar } from "@/components/Calendar";
import { calendarEvents } from "@/lib/calendarEvents";
import { TodayCard } from "@/components/TodayCard";
import { TODAY_COOKIE } from "@/lib/todayCookie";
import { cookies } from "next/headers";
import Link from "next/link";
import { ShoppingList } from "@/components/ShoppingList";
import { Loading } from "@/components/Loading";
import { DashboardProvider } from "@/components/DashboardContext";
import { AddButton } from "@/components/AddButton";
import { ReportIssue } from "@/components/ReportIssue";
import { SECTIONS, type SectionConfig } from "@/config/lifely";
import { DEFAULT_ADD_SECTION } from "@/lib/sections";
import styles from "./page.module.css";

export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <Suspense fallback={<Loading />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  await connection(); // always read fresh data, never a cached copy
  if (!(await pageAllowed())) redirect("/login");
  const problem = storeProblem();
  if (problem) return <p className={styles.notice}>{problem}</p>;

  const today = todayPT();
  const items = await getStore().list();
  const all = withSubtasks(items);
  const view = buildToday(items, today);
  const of = (section: Item["section"]) => all.filter((i) => i.section === section);

  const todayOpen = (await cookies()).get(TODAY_COOKIE)?.value !== "closed";
  const todayCount =
    view.schedule.length + view.todos.length + view.routines.reduce((n, r) => n + r.items.length, 0) + view.travel.length;

  return (
    <DashboardProvider today={today}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{greeting()}</p>
          <h1 className={styles.title}>{formatLongDate(today)}</h1>
        </div>
        <div className={styles.headerActions}>
          <Link href="/calendar" className={styles.headerLink}>Calendar</Link>
          <AddButton section={DEFAULT_ADD_SECTION} label="Add" />
        </div>
      </header>

      <TodayCard count={todayCount} startOpen={todayOpen}>
        <div className={styles.todayGrid}>
          <ItemList heading="Schedule" items={view.schedule} today={today} showSection empty="No appointments today." />
          <ItemList heading="To-do and due soon" items={view.todos} today={today} showSection empty="Nothing urgent." />
          {view.routines.map((r) => (
            <ItemList key={r.section} heading={r.label} items={r.items} today={today} empty="Nothing due today." />
          ))}
          {view.travel.length > 0 && (
            <ItemList heading="Travel coming up" items={view.travel} today={today} subtaskNoun="to-dos" />
          )}
        </div>
      </TodayCard>

      <div className={styles.grid}>
        <SectionCard section="calendar" summary={plural(view.schedule.length, "appointment") + " today"}>
          <div className={styles.cardActions}>
            <AddButton section="calendar" label="Add an appointment" />
            <Link href="/calendar" className={styles.headerLink}>Open the full calendar</Link>
          </div>
          <Calendar events={calendarEvents(all, today)} today={today} />
        </SectionCard>

        {SECTIONS.map((config) => (
          <CategoryCard key={config.id} config={config} items={of(config.id)} today={today} />
        ))}
      </div>

      <footer className={styles.footer}>
        Saved {storeName() === "Notion" ? "in Notion" : "on this computer only"}
        {loginRequired() && <SignOut />}
        <ReportIssue />
      </footer>
    </DashboardProvider>
  );
}

/** One category's card. What's inside depends on its kind (see src/config/lifely.ts). */
function CategoryCard({ config, items, today }: { config: SectionConfig; items: ItemWithSubtasks[]; today: string }) {
  const { id, kind, itemName } = config;
  const add = <AddButton section={id} label={kind === "shopping" ? "Add to the list" : `Add a ${itemName}`} />;
  const notBooked = items.filter((i) => !i.startsAt && !i.startDate);
  const appts = upcoming(items, today);
  const apptList = appts.length > 0 && <ItemList heading="Appointments and events" items={appts} today={today} />;

  if (kind === "trips") {
    const trips = items
      .filter((t) => (t.endDate ?? t.startDate ?? "") >= today)
      .sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""));
    const next = trips[0]?.startDate ? `Next: ${trips[0].title}, ${relativeDays(today, trips[0].startDate)}` : "No trips planned";
    return (
      <SectionCard section={id} summary={next}>
        {add}
        <ItemList items={trips} today={today} subtaskNoun="to-dos" empty="No trips planned." />
      </SectionCard>
    );
  }

  if (kind === "routines") {
    const routines = byNextDue(notBooked, today);
    return (
      <SectionCard section={id} summary={leftToday(routines, today)}>
        {add}
        <ItemList heading={appts.length ? "Routines" : undefined} items={routines} today={today} />
        {apptList}
      </SectionCard>
    );
  }

  if (kind === "shopping") {
    const list = rankItems(notBooked, today);
    const open = list.filter((i) => i.status === "open");
    return (
      <SectionCard section={id} summary={`${plural(open.length, "item")}, ${open.filter((i) => i.priority === "high").length} high priority`}>
        {add}
        <ShoppingList items={list} today={today} section={id} />
        {apptList}
      </SectionCard>
    );
  }

  if (kind === "gifts") {
    const people = rankItems(notBooked, today);
    const got = people.filter((p) => p.status === "done").length;
    return (
      <SectionCard section={id} summary={`${got} of ${plural(people.length, "person", "people")} have a gift`}>
        {add}
        <ItemList items={people} today={today} />
        {apptList}
      </SectionCard>
    );
  }

  // tasks
  const tasks = rankItems(notBooked, today);
  const open = tasks.filter((i) => i.status === "open");
  const summary = appts[0]
    ? `${open.length} open. Next: ${appts[0].title}, ${whenLabel(appts[0], today)}`
    : `${open.length} open, ${open.filter((i) => i.priority === "high").length} high priority`;
  return (
    <SectionCard section={id} summary={summary}>
      {add}
      <ItemList heading={appts.length ? "Tasks" : undefined} items={tasks} today={today} />
      {apptList}
    </SectionCard>
  );
}

/**
 * Appointments and all-day or multi-day events from today on, soonest first.
 * A repeating one shows its next date; an event already under way stays.
 */
function upcoming(items: ItemWithSubtasks[], today: string): ItemWithSubtasks[] {
  const allDay = items.filter((i) => !i.startsAt && i.startDate && (i.endDate ?? i.startDate) >= today);
  const timed = items
    .filter((i) => i.startsAt)
    .map((i) => {
      const next = i.repeat ? nextOccurrence(i, today) : dateInPT(new Date(i.startsAt!));
      return next && next >= today ? atOccurrence(i, next) : undefined;
    })
    .filter((i): i is ItemWithSubtasks => !!i);
  const day = (i: Item) => i.startDate ?? dateInPT(new Date(i.startsAt!));
  return [...allDay, ...timed].sort(
    (a, b) => day(a).localeCompare(day(b)) || (a.startsAt ? Date.parse(a.startsAt) : 0) - (b.startsAt ? Date.parse(b.startsAt) : 0),
  );
}

/** Chores and self care: what is due soonest first. One-offs by due date; done ones last. */
function byNextDue(items: ItemWithSubtasks[], today: string): ItemWithSubtasks[] {
  const key = (i: Item) => {
    if (i.startsAt) return dateInPT(new Date(i.startsAt));
    if (!i.cadence) return i.status === "open" ? (i.dueDate ?? "9998") : "9999";
    if (i.dueDate) return i.dueDate;
    if (i.cadence.kind === "perWeek") return doneThisWeek(i, today) < i.cadence.times ? today : "9999";
    return nextDue(i, today);
  };
  return [...items].sort((a, b) => key(a).localeCompare(key(b)) || a.title.localeCompare(b.title));
}

/** "2 left today" or "All done today" for repeating tasks. */
function leftToday(items: Item[], today: string): string {
  const left = items.filter((i) => isDueToday(i, today) && !doneOn(i, today)).length;
  return left === 0 ? "All done for today" : `${left} left today`;
}

function whenLabel(item: Item, today: string): string {
  if (item.startsAt) return relativeDays(today, dateInPT(new Date(item.startsAt)));
  if (item.startDate) return item.startDate <= today ? "happening now" : relativeDays(today, item.startDate);
  return "";
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}
