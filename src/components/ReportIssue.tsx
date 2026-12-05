"use client";

// "Report an issue": opens a new email to the person who made the Lifely
// template (REPORT_EMAIL in src/config/lifely.ts), already filled in with
// details that help them troubleshoot. Nothing is sent until you press Send
// in your own email app, and you can read or change everything first.

import { useEffect } from "react";
import { LIFELY_VERSION, REPORT_EMAIL, TIME_ZONE } from "@/config/lifely";
import { lastProblem, noteProblem } from "@/lib/lastProblem";
import styles from "./ReportIssue.module.css";

export function ReportIssue() {
  // Remember the last error on the page, so the report can include it.
  useEffect(() => {
    const onError = (e: ErrorEvent) => noteProblem(e.message);
    const onRejection = (e: PromiseRejectionEvent) => noteProblem(String(e.reason?.message ?? e.reason));
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  function report() {
    const details = [
      `Page: ${window.location.origin}${window.location.pathname}`,
      `Browser: ${navigator.userAgent}`,
      `Screen: ${window.innerWidth} x ${window.innerHeight}`,
      `Time: ${new Date().toString()} (Lifely time zone: ${TIME_ZONE})`,
      `Lifely version: ${LIFELY_VERSION}`,
      `Last problem on the page: ${lastProblem() ?? "none noticed"}`,
    ];
    const body = [
      "Hi! Something isn't working on my Lifely.",
      "",
      "What happened:",
      "",
      "",
      "What I expected to happen:",
      "",
      "",
      "(A screenshot helps a lot, if you can add one.)",
      "",
      "---",
      "Details for troubleshooting (added automatically):",
      ...details,
    ].join("\n");
    const subject = "Lifely issue report";
    window.location.href = `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <button type="button" className={styles.link} onClick={report}>
      Report an issue
    </button>
  );
}
