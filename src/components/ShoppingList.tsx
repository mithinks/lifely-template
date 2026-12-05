"use client";

// The shopping list, ranked by urgency, with chips to show one category.

import { useState } from "react";
import type { ItemWithSubtasks, ShoppingCategory } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { ItemList } from "./ItemList";
import styles from "./ShoppingList.module.css";

type Filter = "all" | ShoppingCategory;

export function ShoppingList({ items, today, section }: { items: ItemWithSubtasks[]; today: string; section: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = filter === "all" ? items : items.filter((i) => i.category === filter);
  const options: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    ...(Object.keys(CATEGORY_LABELS) as ShoppingCategory[]).map((c) => ({ id: c, label: CATEGORY_LABELS[c] })),
  ];

  return (
    <>
      <div
        className={styles.chips}
        role="group"
        aria-label="Show category"
        style={{ "--chip-bg": `var(--${section}-bg)`, "--chip-ink": `var(--${section}-ink)` } as React.CSSProperties}
      >
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={filter === o.id ? styles.chipOn : styles.chip}
            aria-pressed={filter === o.id}
            onClick={() => setFilter(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <ItemList items={shown} today={today} empty="Nothing to buy here." />
    </>
  );
}
