// The data layer. Pages and API routes only talk to `getStore()`, never to
// the data source directly, so swapping to Notion or a Google Sheet later
// means writing one new class that matches `ItemStore`.
//
// Two stores:
//   NotionStore  when NOTION_TOKEN and NOTION_DATA_SOURCE_ID are set
//                (.env.local here, Vercel environment variables when deployed)
//   FileStore    otherwise: `.data/items.json` in the project folder, filled
//                with sample data on first run (delete it to start over)
//
// This file runs on the server only. The Notion key is read from an
// environment variable here and never reaches the browser.

import "server-only";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import type { Item } from "@/lib/types";
import { isKind, needsPriorityOrDue } from "@/lib/sections";
import { buildMockItems } from "@/data/items";
import { InputError } from "@/lib/validate";
import { fromNotionPage, isNotionId, notion, NotionError, queryAll, toNotionProperties, type NotionPage } from "@/lib/notion";

export type NewItem = Omit<Item, "id" | "createdAt" | "updatedAt">;

export interface ItemStore {
  list(): Promise<Item[]>;
  get(id: string): Promise<Item | undefined>;
  create(input: NewItem): Promise<Item>;
  /** Fields set to undefined are cleared. */
  update(id: string, changes: Partial<Item>): Promise<Item>;
  /** Removes the item and its subtasks. */
  remove(id: string): Promise<void>;
}

/** Fields an edit is allowed to change. Ids, section and timestamps are managed here. */
const EDITABLE: (keyof Item)[] = [
  "title", "notes", "priority", "dueDate", "startsAt", "endsAt", "startDate", "endDate",
  "location", "cadence", "doneDates", "category", "gift", "status", "completedAt", "snoozedUntil", "order", "repeat", "flights",
];

/** Rules every saved item must follow. Returns a problem, or null. */
export function checkItem(item: Item): string | null {
  if (!item.title?.trim()) return "Give it a title.";
  const isActionItem =
    needsPriorityOrDue(item.section) && !item.parentId && !item.startsAt && !item.startDate && !item.cadence;
  if (isActionItem && !item.priority && !item.dueDate) {
    return "Give this item a priority or a due date.";
  }
  if (item.endsAt && item.startsAt && Date.parse(item.endsAt) < Date.parse(item.startsAt)) {
    return "The end time is before the start.";
  }
  if (item.endDate && item.startDate && item.endDate < item.startDate) return "The end date is before the start.";
  if (item.repeat && !item.startsAt) return "Only appointments can repeat.";
  if (item.flights?.length && !isKind(item.section, "trips")) return "Only trips can have flights.";
  if (item.repeat?.until && item.startsAt && item.repeat.until < item.startsAt.slice(0, 10)) {
    return "The repeat end date is before the first date.";
  }
  return null;
}

/** The item with allowed changes applied, checked against the rules. */
function applyChanges(current: Item, changes: Partial<Item>): Item {
  const next: Item = { ...current, updatedAt: new Date().toISOString() };
  for (const key of EDITABLE) {
    if (key in changes) Object.assign(next, { [key]: changes[key] });
  }
  withoutEmpty(next);
  const problem = checkItem(next);
  if (problem) throw new InputError(problem);
  return next;
}

function withoutEmpty(item: Item): Item {
  delete item.series;
  delete item.flightOf;
  for (const key of Object.keys(item) as (keyof Item)[]) {
    if (item[key] === undefined) delete item[key];
  }
  return item;
}

class FileStore implements ItemStore {
  private items: Item[] | null = null;
  private saving: Promise<void> = Promise.resolve();

  constructor(private file: string) {}

  private async load(): Promise<Item[]> {
    if (this.items) return this.items;
    try {
      this.items = JSON.parse(await readFile(this.file, "utf8")) as Item[];
    } catch {
      this.items = buildMockItems();
      await this.save();
    }
    return this.items;
  }

  /** Write to a temp file then swap it in, so a crash never leaves half a file. */
  private save(): Promise<void> {
    const snapshot = JSON.stringify(this.items, null, 2);
    this.saving = this.saving.then(async () => {
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(`${this.file}.tmp`, snapshot, "utf8");
      await rename(`${this.file}.tmp`, this.file);
    });
    return this.saving;
  }

  async list() {
    return (await this.load()).map((i) => ({ ...i }));
  }

  async get(id: string) {
    const found = (await this.load()).find((i) => i.id === id);
    return found && { ...found };
  }

  async create(input: NewItem) {
    const items = await this.load();
    const now = new Date().toISOString();
    const item = withoutEmpty({ ...input, id: crypto.randomUUID(), createdAt: now, updatedAt: now });
    const problem = checkItem(item);
    if (problem) throw new InputError(problem);
    items.push(item);
    await this.save();
    return { ...item };
  }

  async update(id: string, changes: Partial<Item>) {
    const items = await this.load();
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) throw new InputError("That item no longer exists.");

    const next = applyChanges(items[index], changes);
    items[index] = next;
    await this.save();
    return { ...next };
  }

  async remove(id: string) {
    const items = await this.load();
    this.items = items.filter((i) => i.id !== id && i.parentId !== id);
    await this.save();
  }
}

/** Items as rows in a Notion database. Every call reads Notion fresh, so edits made in Notion show up too. */
class NotionStore implements ItemStore {
  constructor(private token: string, private dataSourceId: string) {}

  private call<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown) {
    return notion<T>(this.token, method, path, body);
  }

  async list() {
    const pages = await queryAll(this.token, this.dataSourceId);
    return pages.map(fromNotionPage).filter((i): i is Item => !!i);
  }

  async get(id: string) {
    if (!isNotionId(id)) return undefined;
    try {
      const page = await this.call<NotionPage & { parent?: { data_source_id?: string } }>("GET", `/pages/${id}`);
      const sameSource = page.parent?.data_source_id?.replace(/-/g, "") === this.dataSourceId.replace(/-/g, "");
      return page.in_trash || !sameSource ? undefined : fromNotionPage(page);
    } catch (error) {
      if (error instanceof NotionError && (error.status === 404 || error.status === 400)) return undefined;
      throw error;
    }
  }

  async create(input: NewItem) {
    const draft = withoutEmpty({ ...input, id: "new", createdAt: "", updatedAt: "" });
    const problem = checkItem(draft);
    if (problem) throw new InputError(problem);
    const page = await this.call<NotionPage>("POST", "/pages", {
      parent: { type: "data_source_id", data_source_id: this.dataSourceId },
      properties: toNotionProperties(draft),
    });
    return fromNotionPage(page) ?? draft;
  }

  async update(id: string, changes: Partial<Item>) {
    const current = await this.get(id);
    if (!current) throw new InputError("That item no longer exists.");
    const next = applyChanges(current, changes);
    const page = await this.call<NotionPage>("PATCH", `/pages/${id}`, { properties: toNotionProperties(next) });
    return fromNotionPage(page) ?? next;
  }

  async remove(id: string) {
    if (!isNotionId(id)) return;
    const children = (await this.list()).filter((i) => i.parentId === id);
    for (const child of children) await this.call("PATCH", `/pages/${child.id}`, { in_trash: true });
    await this.call("PATCH", `/pages/${id}`, { in_trash: true });
  }
}

// Keep one store across hot reloads in development.
const globalForStore = globalThis as unknown as { itemStore?: ItemStore };

export function getStore(): ItemStore {
  if (!globalForStore.itemStore) {
    const problem = storeProblem();
    if (problem) throw new Error(problem);
    const { NOTION_TOKEN, NOTION_DATA_SOURCE_ID } = process.env;
    globalForStore.itemStore =
      NOTION_TOKEN && NOTION_DATA_SOURCE_ID
        ? new NotionStore(NOTION_TOKEN, NOTION_DATA_SOURCE_ID)
        : new FileStore(path.join(process.cwd(), ".data", "items.json"));
  }
  return globalForStore.itemStore;
}

/** A message to show instead of the dashboard, if the data can't work here. */
export function storeProblem(): string | null {
  if (process.env.VERCEL && storeName() !== "Notion") {
    return "Lifely is online but not connected to Notion yet. Add NOTION_TOKEN and NOTION_DATA_SOURCE_ID in Vercel's environment variables, then redeploy.";
  }
  return null;
}

/** Which store is in use, for the page footer. */
export function storeName(): "Notion" | "local file" {
  return process.env.NOTION_TOKEN && process.env.NOTION_DATA_SOURCE_ID ? "Notion" : "local file";
}
