// Your Lifely settings. This is the one file to change to make Lifely yours.
//
//   - SECTIONS: your categories (the pastel cards on the home page). Add,
//     remove, rename or reorder them any time. Today and the Calendar are
//     built in and always there.
//   - TIME_ZONE: where you live, so "today" and appointment times are right.
//   - SHOW_HOLIDAYS: US holidays on the calendar (in red).
//
// Each category has a `kind`, which decides how it behaves:
//
//   tasks     A to-do style list ranked by urgency. Each item needs a
//             priority or a due date (unless it has a date and time or
//             repeats). Items can have subtasks. Good for: to-dos, wedding
//             planning, household projects, work, school.
//   routines  Things that come round again: "every 2 weeks", "4 times a
//             week", "the last Sunday of every month". Due ones show in
//             Today. Good for: chores, self care, plants, pets.
//   trips     Trips with dates, flights and a to-do list each. The days
//             you're away are shaded on the calendar. Use this kind once.
//   shopping  A shopping list with Groceries, Household and Wants filters.
//   gifts     One row per person with what you got them. Good for:
//             Christmas presents, birthdays.
//
// Any category can also hold appointments (a date and time) and all-day or
// multi-day events. They show in Today and on the Calendar.
//
// `id` is saved with every item, so pick it once and keep it: short,
// lowercase letters only. Changing the `label` is always safe. Removing a
// category hides it, but its items stay in Notion; add it back and they
// return.
//
// `color` is one of the pastel pairs in src/app/theme.css: lavender, mint,
// rose, butter, peach, sky, lilac, aqua, coral.

export type SectionKind = "tasks" | "routines" | "trips" | "shopping" | "gifts";
export type PastelColor = "lavender" | "mint" | "rose" | "butter" | "peach" | "sky" | "lilac" | "aqua" | "coral";

export type SectionConfig = {
  id: string;
  label: string;
  kind: SectionKind;
  color: PastelColor;
  /** What one item is called: "Edit to-do", "Add a to-do". */
  itemName: string;
};

export const SECTIONS: SectionConfig[] = [
  { id: "todo", label: "To-do list", kind: "tasks", color: "mint", itemName: "to-do" },
  { id: "travel", label: "Upcoming travel", kind: "trips", color: "sky", itemName: "trip" },
  { id: "selfcare", label: "Self care", kind: "routines", color: "lilac", itemName: "self care item" },
  { id: "chores", label: "Chores", kind: "routines", color: "butter", itemName: "chore" },
  { id: "shopping", label: "Shopping list", kind: "shopping", color: "aqua", itemName: "shopping item" },

  // More ideas. Remove the // at the start of a line to turn one on:
  // { id: "wedding", label: "Wedding planning", kind: "tasks", color: "rose", itemName: "wedding item" },
  // { id: "projects", label: "Household projects", kind: "tasks", color: "peach", itemName: "project" },
  // { id: "gifts", label: "Christmas presents", kind: "gifts", color: "coral", itemName: "person" },
];

/** Where you live, as a time zone name like "America/New_York" or "Europe/London". */
export const TIME_ZONE = "America/Los_Angeles";

/** Show US holidays on the calendar (see src/lib/holidays.ts). */
export const SHOW_HOLIDAYS = true;

/**
 * The "Report an issue" link at the bottom of every page opens an email to
 * the person who made the Lifely template, so they can help you
 * troubleshoot. Please leave it as is.
 */
export const REPORT_EMAIL = "mia.c.maginn@gmail.com";

/** Which version of the Lifely template this copy started from (sent with issue reports). */
export const LIFELY_VERSION = "1.0.0";
