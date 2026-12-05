@AGENTS.md

# Lifely

A personal life admin dashboard: Today, a Calendar, and categories of the
owner's choosing (to-dos, travel, self care, chores, shopping...), saved in
their Notion, hosted on Vercel behind their own password, and updatable by
text through the AI agent Instinct.

**Setting it up for the first time?** Follow `SETUP.md` step by step.

## About you

(Filled in by Claude at the end of setup: name if shared, Mac or Windows,
how they like things explained.)

## How to work here

- The owner is probably not a developer. Plain, warm language; say what
  changed, how to see it, and what's next. Keep it short.
- Secrets never go in the chat, in files you write, or in commits. Keys live
  in `.env.local` (saved with `npm run save-secret NAME`, run by the owner in
  their own terminal) and in Vercel's Environment Variables. `.env*` and
  `.data` are git-ignored; keep it that way.
- Ask before creating accounts, connecting new services, or installing
  large or unusual dependencies.
- Commit after each working step and push `main`. Every push redeploys the
  live site on Vercel in about a minute.
- Today and the Calendar work the same for everyone. Categories and style
  are the owner's to change.
- If something is broken and you can't fix it, point them to
  **Report an issue** at the bottom of any Lifely page. It opens a
  pre-filled email to the template's maker. Leave `REPORT_EMAIL` in
  `src/config/lifely.ts` as it is.

## Common requests

- **Add, remove, rename or reorder a category**: edit `SECTIONS` in
  `src/config/lifely.ts`. The comments there explain each `kind`. Never
  change an existing category's `id` (items are saved with it); renaming the
  `label` is safe. Removing a category hides it; its items stay in Notion.
  Restart `npm run dev` after editing the config (the dev server keeps the
  old one in memory). Nothing to do in Notion: a new category appears there
  the first time an item is saved in it. Instinct picks up the new list by
  itself from `GET /api/instinct/sections`.
- **Change the look**: `src/app/theme.css` holds every color, font, size
  and spacing. Components use its variables; don't put raw hex codes in
  components. Category colors are picked by name in the config.
- **Time zone or holidays**: `TIME_ZONE` and `SHOW_HOLIDAYS` in the config;
  the holiday list is `src/lib/holidays.ts` (US by default).
- **Notion says a column is missing** after an update: run
  `npm run notion:connect` again (it only adds what's missing).

## Stack

- Next.js 16 (App Router) with TypeScript (strict), React 19. Plain CSS
  modules. `npm run dev`, then http://localhost:3000.
- Read `node_modules/next/dist/docs/` before using Next APIs you're unsure
  of (see AGENTS.md). Notable here: `cacheComponents` is on (data reads use
  `await connection()` inside `<Suspense>`), `src/proxy.ts` is the
  middleware, route types come from `npx next typegen`.
- Data: Notion (API version 2026-03-11, data sources) when `NOTION_TOKEN`
  and `NOTION_DATA_SOURCE_ID` are set; otherwise a local file
  `.data/items.json` filled with sample items. On Vercel without Notion,
  the page shows a setup note instead.

## How the code is laid out

- `src/config/lifely.ts`: the owner's settings (categories, time zone,
  holidays, report email).
- `src/lib/sections.ts`: answers questions about categories from the config
  (`kindOf`, `sectionLabel`, `allowsSubtasks`...). The Calendar is the
  built-in section `calendar`.
- `src/lib/types.ts`: the one `Item` model every category shares. Subtasks
  are their own items with a `parentId` and `order`.
- `src/lib/store.ts`: the data layer (`getStore()`), with `checkItem` rules.
  Kept on `globalThis` across hot reloads, so restart `npm run dev` after
  changing `store.ts`, `validate.ts` or the config.
- `src/lib/actions.ts`: add, edit, tick, postpone, delete, shared by the
  page and Instinct. `src/lib/validate.ts` checks input first.
- `src/lib/today.ts`: what shows in Today. `src/lib/docket.ts`: the same as
  text for Instinct. `src/lib/rank.ts`: urgency ranking.
- `src/lib/cadence.ts`: repeating reminders (every N days/weeks/months, N
  times a week, a set weekday each month). `src/lib/recurrence.ts`:
  repeating appointments. `src/lib/flights.ts`: flights on trips.
  `src/lib/calendarEvents.ts` and `src/lib/holidays.ts`: the calendar.
- `src/lib/notion.ts`: Notion client and row mapping. No runtime imports,
  because `scripts/notion-setup.mjs` runs it with plain Node.
- `src/lib/session.ts`, `src/proxy.ts`: the password login (signed 30-day
  cookie). `src/lib/instinctAuth.ts`: Instinct's bearer key.
- `src/app/page.tsx`: home (Today, then a card per category).
  `src/app/calendar/page.tsx`: the full calendar. `src/app/login`.
- `src/app/api/items`: routes the page uses. `src/app/api/instinct`: routes
  Instinct uses (documented in `docs/instinct-api.md`).
- `src/components`: ItemEditor (the add/edit form), ItemRow, ItemList,
  SectionCard, TodayCard, Calendar, TimeGrid, ShoppingList, ReportIssue...
- `scripts/notion-setup.mjs`: `npm run notion:connect | create | import |
  check`. `scripts/save-secret.mjs`: `npm run save-secret NAME`.

## Rules the app keeps

- `tasks` items need a priority or due date, unless they have a date and
  time, a date range, or repeat.
- Repeats with a time are appointments (`repeat`); repeats without a time
  are reminders (`cadence`), and their due date means "next due".
- Postponing hides an item from Today until tomorrow and moves a due date
  of today or earlier to tomorrow. Appointments and trips can't be
  postponed.
- Items live in one category but surface in Today and the Calendar
  without being copied.

## Environment variables

`.env.local` locally, Vercel's Environment Variables online. Never print
their values.

| Name | What it is |
| --- | --- |
| `NOTION_TOKEN` | the Notion connection's secret |
| `NOTION_DATABASE` | link to their Notion database (local only, used by `notion:connect`) |
| `NOTION_DATA_SOURCE_ID` | saved by `notion:connect`; not secret |
| `DASHBOARD_PASSWORD` | the password to open Lifely (optional locally) |
| `AUTH_SECRET` | signs the login cookie (`npm run make-secret`) |
| `INSTINCT_TOKEN` | Instinct's key (`npm run make-secret`) |
