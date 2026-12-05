"use client";

// The Today card at the top of the home page. Tap its heading to fold it
// away. A cookie remembers that on this device, so the page loads the same
// way next time.

import { useState, type ReactNode } from "react";
import { TODAY_COOKIE } from "@/lib/todayCookie";
import styles from "./TodayCard.module.css";


type Props = { count: number; startOpen: boolean; children: ReactNode };

export function TodayCard({ count, startOpen, children }: Props) {
  const [open, setOpen] = useState(startOpen);

  function toggle() {
    setOpen(!open);
    document.cookie = `${TODAY_COOKIE}=${open ? "closed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <section className={styles.card} aria-labelledby="today-title">
      <h2 id="today-title" className={styles.heading}>
        <button type="button" className={styles.toggle} aria-expanded={open} aria-controls="today-body" onClick={toggle}>
          <span className={styles.title}>Today</span>
          <span className={styles.count}>{count === 1 ? "1 thing" : `${count} things`}</span>
          <span className={open ? styles.chevronOpen : styles.chevron} aria-hidden>▾</span>
        </button>
      </h2>
      {open && <div id="today-body">{children}</div>}
    </section>
  );
}
