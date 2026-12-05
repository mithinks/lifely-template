"use client";

// "+ Add" button that opens the add window for a section.

import type { Section } from "@/lib/types";
import { useDashboard } from "./DashboardContext";
import styles from "./AddButton.module.css";

export function AddButton({ section, label }: { section: Section; label: string }) {
  const { openAdd } = useDashboard();
  return (
    <button
      type="button"
      className={styles.add}
      style={{ background: `var(--${section}-bg)`, color: `var(--${section}-ink)` }}
      onClick={() => openAdd(section)}
    >
      <span aria-hidden>+</span> {label}
    </button>
  );
}
