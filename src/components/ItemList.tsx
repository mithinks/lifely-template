// A list of items with an optional small heading and an empty message.

import type { ItemWithSubtasks } from "@/lib/types";
import { ItemRow } from "./ItemRow";
import styles from "./ItemList.module.css";

type Props = {
  items: ItemWithSubtasks[];
  today: string;
  heading?: string;
  empty?: string;
  showSection?: boolean;
  subtaskNoun?: string;
};

export function ItemList({ items, today, heading, empty = "Nothing here yet.", showSection, subtaskNoun }: Props) {
  return (
    <div className={styles.group}>
      {heading && <h3 className={styles.heading}>{heading}</h3>}
      {items.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <ItemRow key={item.id} item={item} today={today} showSection={showSection} subtaskNoun={subtaskNoun} />
          ))}
        </ul>
      )}
    </div>
  );
}
