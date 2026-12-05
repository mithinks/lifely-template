// The sign-in page: one password field.

import { Suspense } from "react";
import { ReportIssue } from "@/components/ReportIssue";
import styles from "./login.module.css";

const MESSAGES: Record<string, string> = {
  wrong: "That password didn't match. Try again.",
  setup: "The login isn't set up yet. Add DASHBOARD_PASSWORD and AUTH_SECRET to the settings.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className={styles.page}>
      <form method="post" action="/api/login" className={styles.card}>
        <h1 className={styles.title}>Lifely</h1>
        <label className={styles.field}>
          <span>Password</span>
          <input type="password" name="password" autoComplete="current-password" required autoFocus />
        </label>
        <Suspense>
          <ErrorMessage searchParams={searchParams} />
        </Suspense>
        <button type="submit" className={styles.button}>Sign in</button>
      </form>
      <p className={styles.help}>
        <ReportIssue />
      </p>
    </main>
  );
}

async function ErrorMessage({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const error = (await searchParams).error;
  const message = typeof error === "string" ? MESSAGES[error] : undefined;
  return message ? <p role="alert" className={styles.error}>{message}</p> : null;
}
