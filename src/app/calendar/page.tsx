// The calendar page: the same appointments, trips and flights as the
// calendar card on the home page, with room to see them. Month, Week and
// Day, where Week and Day are laid out hour by hour.

import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getStore, storeProblem } from "@/lib/store";
import { pageAllowed } from "@/lib/session";
import { withSubtasks } from "@/lib/today";
import { todayPT } from "@/lib/dates";
import { calendarEvents } from "@/lib/calendarEvents";
import { Calendar } from "@/components/Calendar";
import { Loading } from "@/components/Loading";
import { DashboardProvider } from "@/components/DashboardContext";
import { AddButton } from "@/components/AddButton";
import { ReportIssue } from "@/components/ReportIssue";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Calendar · Lifely" };

export default function CalendarPage() {
  return (
    <main className={styles.page}>
      <Suspense fallback={<Loading />}>
        <FullCalendar />
      </Suspense>
    </main>
  );
}

async function FullCalendar() {
  await connection(); // always read fresh data, never a cached copy
  if (!(await pageAllowed())) redirect("/login");
  const problem = storeProblem();
  if (problem) return <p className={styles.notice}>{problem}</p>;

  const today = todayPT();
  const all = withSubtasks(await getStore().list());

  return (
    <DashboardProvider today={today}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            <Link href="/" className={styles.backLink}>‹ Home</Link>
          </p>
          <h1 className={styles.title}>Calendar</h1>
        </div>
        <AddButton section="calendar" label="Add" />
      </header>
      <Calendar events={calendarEvents(all, today)} today={today} full />
      <footer className={styles.footer}>
        <ReportIssue />
      </footer>
    </DashboardProvider>
  );
}
