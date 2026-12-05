// Ranking by urgency, used by "tasks" categories (to-dos, wedding planning, household
// projects) and the shopping list. Priority and due dates are blended into
// one order rather than shown as separate lists:
//
//   1. High priority, or due in under a week (overdue counts)
//   2. Medium priority
//   3. Due in under two weeks
//   4. Low priority
//   5. Everything else (due later, no priority)
//
// Inside each tier: earliest due date first, then higher priority.

import type { Item, Priority } from "@/lib/types";
import { daysBetween } from "@/lib/dates";
import { nextDue } from "@/lib/cadence";

/** When it's due: a repeating reminder's next due date, otherwise its due date. */
function dueOf(item: Item, today: string): string | undefined {
  return item.cadence ? nextDue(item, today) : item.dueDate;
}

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function urgencyTier(item: Item, today: string): number {
  const due = dueOf(item, today);
  const daysLeft = due ? daysBetween(today, due) : Infinity;
  if (item.priority === "high" || daysLeft < 7) return 1;
  if (item.priority === "medium") return 2;
  if (daysLeft < 14) return 3;
  if (item.priority === "low") return 4;
  return 5;
}

export function byUrgency(today: string) {
  return (a: Item, b: Item): number =>
    urgencyTier(a, today) - urgencyTier(b, today) ||
    (dueOf(a, today) ?? "9999").localeCompare(dueOf(b, today) ?? "9999") ||
    (a.priority ? PRIORITY_ORDER[a.priority] : 3) - (b.priority ? PRIORITY_ORDER[b.priority] : 3) ||
    a.title.localeCompare(b.title);
}

/** Open items first (ranked by urgency), finished items after. */
export function rankItems<T extends Item>(items: T[], today: string): T[] {
  const open = items.filter((i) => i.status === "open").sort(byUrgency(today));
  const done = items.filter((i) => i.status === "done");
  return [...open, ...done];
}
