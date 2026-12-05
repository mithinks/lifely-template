// The things you can do to an item. The page's API and Instinct's API both
// call these, so an edit made by text behaves exactly like one made on the
// page.

import "server-only";
import type { Item, ItemWithSubtasks } from "@/lib/types";
import { allowsSubtasks } from "@/lib/sections";
import { getStore } from "@/lib/store";
import { addDays, todayPT } from "@/lib/dates";
import { InputError, type ItemInput, type SubtaskInput } from "@/lib/validate";
import { subtasksOf } from "@/lib/today";
import { doneOn, isSubtaskDone, roundStart } from "@/lib/cadence";

export async function getWithSubtasks(id: string): Promise<ItemWithSubtasks | undefined> {
  const items = await getStore().list();
  const item = items.find((i) => i.id === id);
  return item && { ...item, subtasks: subtasksOf(items, id) };
}

export async function createItem(input: ItemInput): Promise<ItemWithSubtasks> {
  const { subtasks, ...fields } = input;
  if (!fields.section) throw new InputError("Choose a section.");
  if (!fields.title) throw new InputError("Give it a title.");
  const item = await getStore().create({ status: "open", ...fields, section: fields.section, title: fields.title });
  if (subtasks?.length) await syncSubtasks(item, subtasks);
  return (await getWithSubtasks(item.id))!;
}

export async function updateItem(id: string, input: ItemInput): Promise<ItemWithSubtasks> {
  const { subtasks, section: _ignored, ...fields } = input;
  void _ignored; // moving an item to another section is not supported yet
  const current = await getStore().get(id);
  if (!current) throw new InputError("That item no longer exists.");

  if (fields.status && fields.status !== current.status) {
    fields.completedAt = fields.status === "done" ? new Date().toISOString() : undefined;
  }
  const item = await getStore().update(id, fields);
  if (subtasks) await syncSubtasks(item, subtasks);
  return (await getWithSubtasks(id))!;
}

/** Make an item's subtasks match the list given: add new, rename, remove missing. */
async function syncSubtasks(parent: Item, wanted: SubtaskInput[]) {
  if (!allowsSubtasks(parent.section)) return;
  const store = getStore();
  const existing = (await store.list()).filter((i) => i.parentId === parent.id);
  const keep = new Set(wanted.map((s) => s.id).filter(Boolean));

  for (const old of existing) if (!keep.has(old.id)) await store.remove(old.id);
  for (const [order, sub] of wanted.entries()) {
    const status = sub.status ?? "open";
    const current = sub.id && existing.find((e) => e.id === sub.id);
    if (current) {
      // Only write when something changed, to keep Notion calls down.
      if (current.title !== sub.title || current.status !== status || current.order !== order) {
        await store.update(current.id, { title: sub.title, status, order });
      }
    } else {
      await store.create({ section: parent.section, parentId: parent.id, title: sub.title, status, order });
    }
  }
}

/** Tick on or off. A repeating task records today as done and stays on its cadence. */
export async function toggleItem(id: string): Promise<Item> {
  const store = getStore();
  const item = await store.get(id);
  if (!item) throw new InputError("That item no longer exists.");
  const today = todayPT();

  // A subtask of a repeating chore: ticks count for this round only.
  const parent = item.parentId ? await store.get(item.parentId) : undefined;
  if (parent?.cadence) return toggleRoundSubtask(item, parent, today);

  if (item.cadence) {
    const dates = item.doneDates ?? [];
    const nowDone = !dates.includes(today);
    // Ticking the chore ticks its subtasks for this round too, and unticking undoes it.
    const subs = (await store.list()).filter((i) => i.parentId === item.id);
    for (const sub of subs) {
      const subDates = sub.doneDates ?? [];
      if (nowDone && !isSubtaskDone(sub, item, today)) {
        await store.update(sub.id, { doneDates: [...subDates, today] });
      } else if (!nowDone && subDates.includes(today)) {
        await store.update(sub.id, { doneDates: subDates.filter((d) => d !== today) });
      }
    }
    return store.update(id, {
      doneDates: nowDone ? [...dates, today] : dates.filter((d) => d !== today),
      // Done: a "Next due" date has been used up, so the schedule takes over.
      ...(nowDone && item.dueDate ? { dueDate: undefined } : {}),
    });
  }
  return item.status === "open"
    ? getStore().update(id, { status: "done", completedAt: new Date().toISOString() })
    : getStore().update(id, { status: "open", completedAt: undefined });
}

/**
 * Tick or untick a subtask of a repeating chore. When every subtask is ticked,
 * the chore is done for today; unticking one undoes that.
 */
async function toggleRoundSubtask(sub: Item, parent: Item, today: string): Promise<Item> {
  const store = getStore();
  const start = roundStart(parent, today);
  const dates = sub.doneDates ?? [];

  if (isSubtaskDone(sub, parent, today)) {
    // Untick: drop this round's ticks, and the chore is no longer done today.
    const updated = await store.update(sub.id, { doneDates: dates.filter((d) => d < start || d > today) });
    if (doneOn(parent, today)) {
      await store.update(parent.id, { doneDates: (parent.doneDates ?? []).filter((d) => d !== today) });
    }
    return updated;
  }

  const updated = await store.update(sub.id, { doneDates: [...dates, today] });
  const siblings = (await store.list()).filter((i) => i.parentId === parent.id);
  const allDone = siblings.every((s) => (s.id === sub.id ? true : isSubtaskDone(s, parent, today)));
  if (allDone && !doneOn(parent, today)) {
    await store.update(parent.id, {
      doneDates: [...(parent.doneDates ?? []), today],
      ...(parent.dueDate ? { dueDate: undefined } : {}),
    });
  }
  return updated;
}

/**
 * Postpone to tomorrow: hide it from Today until tomorrow, and if it was due
 * today or earlier, move the due date to tomorrow. Returns the fields that
 * undo it.
 */
export async function postponeItem(id: string): Promise<{ item: Item; undo: Record<string, string | null> }> {
  const item = await getStore().get(id);
  if (!item) throw new InputError("That item no longer exists.");
  if (item.startsAt || item.startDate) throw new InputError("Appointments and trips can't be postponed. Edit the date instead.");

  const today = todayPT();
  const tomorrow = addDays(today, 1);
  const changes: Partial<Item> = { snoozedUntil: tomorrow };
  const undo: Record<string, string | null> = { snoozedUntil: item.snoozedUntil ?? null };
  // A repeating reminder moves its "Next due" to tomorrow; anything else due
  // today or earlier moves its due date.
  if (item.cadence || (item.dueDate && item.dueDate <= today)) {
    changes.dueDate = tomorrow;
    undo.dueDate = item.dueDate ?? null;
  }
  return { item: await getStore().update(id, changes), undo };
}

export async function deleteItem(id: string): Promise<void> {
  if (!(await getStore().get(id))) throw new InputError("That item no longer exists.");
  await getStore().remove(id);
}
