// Questions about categories ("sections"), answered from src/config/lifely.ts.
// The Calendar is a built-in section of its own: items saved there are
// plain appointments and events.

import { SECTIONS, type SectionConfig, type SectionKind } from "@/config/lifely";

export const CALENDAR_ID = "calendar";

/** Every section an item can be saved in: the Calendar, then your categories. */
export const SECTION_IDS: string[] = [CALENDAR_ID, ...SECTIONS.map((s) => s.id)];

export function sectionConfig(id: string): SectionConfig | undefined {
  return SECTIONS.find((s) => s.id === id);
}

/** How a section behaves, or "calendar". Undefined for a section that's been removed. */
export function kindOf(id: string): SectionKind | "calendar" | undefined {
  return id === CALENDAR_ID ? "calendar" : sectionConfig(id)?.kind;
}

export function isKind(id: string, kind: SectionKind): boolean {
  return kindOf(id) === kind;
}

export function sectionLabel(id: string): string {
  return id === CALENDAR_ID ? "Calendar" : (sectionConfig(id)?.label ?? id);
}

/** "to-do", "trip", "appointment" */
export function itemName(id: string): string {
  return id === CALENDAR_ID ? "appointment" : (sectionConfig(id)?.itemName ?? "item");
}

/** To-do style items need a priority or a due date (unless they have a date or repeat). */
export function needsPriorityOrDue(id: string): boolean {
  return isKind(id, "tasks");
}

/** Which sections' items can be broken into subtasks. */
export function allowsSubtasks(id: string): boolean {
  const kind = kindOf(id);
  return kind === "tasks" || kind === "routines" || kind === "trips";
}

/** The main to-do list: the first "tasks" category. Its items don't need a section label in Today. */
export const PRIMARY_TASKS_ID: string | undefined = SECTIONS.find((s) => s.kind === "tasks")?.id;

/** Where the "+ Add" button at the top starts. */
export const DEFAULT_ADD_SECTION: string = PRIMARY_TASKS_ID ?? SECTIONS[0]?.id ?? CALENDAR_ID;

/**
 * CSS that gives each section its pastel pair, as --<id>-bg and --<id>-ink,
 * pointing at the palette in theme.css. Added to every page by layout.tsx.
 */
export function sectionColorCss(): string {
  const lines = SECTIONS.map((s) => `--${s.id}-bg: var(--${s.color}-bg); --${s.id}-ink: var(--${s.color}-ink);`);
  return `:root { ${lines.join(" ")} }`;
}
