"use client";

// A section on the home page: a pastel card with a title and a one-line
// summary. Tap it to open it out to full width and see everything inside.

import { useState, type ReactNode } from "react";
import type { Section } from "@/lib/types";
import { sectionLabel } from "@/lib/sections";
import styles from "./SectionCard.module.css";

type Props = {
  section: Section;
  summary: string;
  children: ReactNode;
};

export function SectionCard({ section, summary, children }: Props) {
  const [open, setOpen] = useState(false);
  const bodyId = `section-${section}`;

  return (
    <section
      className={open ? styles.cardOpen : styles.card}
      style={{ background: `var(--${section}-bg)` }}
      aria-labelledby={`${bodyId}-title`}
    >
      <h2 id={`${bodyId}-title`} className={styles.heading}>
        <button
          type="button"
          className={styles.header}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
        >
          <span className={styles.text}>
            <span className={styles.title} style={{ color: `var(--${section}-ink)` }}>
              {sectionLabel(section)}
            </span>
            <span className="sr-only">, </span>
            <span className={styles.summary}>{summary}</span>
          </span>
          <span className={open ? styles.chevronOpen : styles.chevron} aria-hidden>▾</span>
        </button>
      </h2>

      {open && (
        <div id={bodyId} className={styles.body}>
          {children}
        </div>
      )}
    </section>
  );
}
