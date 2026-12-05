# Connecting Instinct to Lifely

This page is written for Instinct. Its owner will give it to Instinct along
with two things to keep private: their Lifely web address and Lifely's
secret key for Instinct. Neither is written here.

Always use that key. Never sign in to Lifely with its owner's password, and
never ask them for it: everything Instinct needs is in the routes below.

## How to reach Lifely

Every request goes to `<Lifely address>/api/instinct/...` and must carry the
key in a header:

```
Authorization: Bearer <secret key>
```

Requests without the right key get `401 Not allowed`. Replies are JSON. When
something is wrong with a request, the reply is `400` with
`{ "error": "a plain message" }` that can be passed on to the owner as is.

## First: find out which categories this Lifely has

Every Lifely has its own categories. Ask for them before adding anything,
and again if a section is ever rejected:

```
GET /api/instinct/sections
```

The reply lists each category's `id` (use it as `section`), its `label`
(what the owner calls it) and its `kind`, plus the owner's `timeZone`:

| Kind | What it holds |
| --- | --- |
| `calendar` | Always there. Plain appointments and events. |
| `tasks` | To-dos ranked by urgency. Each needs a `priority` or `dueDate` (unless it has a time, dates or repeats). Subtasks allowed. |
| `routines` | Things that come round again (`cadence`), like chores or self care. Subtasks allowed. |
| `trips` | Trips with `startDate`, `endDate`, `location`, `flights` and to-dos (subtasks). |
| `shopping` | Shopping items with a `category`: `groceries`, `household` or `wants`. |
| `gifts` | One row per person (`title` is their name) with the `gift`. `status: "done"` means it's bought. |

Any category can also hold appointments and multi-day events.

## Dates and times

Dates are `YYYY-MM-DD`. Times are full ISO date-times with the owner's
time zone offset, for example `2026-11-27T15:00:00-08:00` for 3pm in
Los Angeles in winter. Use the offset for the owner's `timeZone` on that
date (it changes with daylight saving). Sending `null` for a field clears it.

## Texts Instinct can send

| Text | Call |
| --- | --- |
| Morning summary | `GET /api/instinct/today` and send its `text` |
| The week ahead | `GET /api/instinct/week` and send its `text` |
| Meal plan and ingredients | Suggest meals, then add the ingredients to the shopping category with one `POST /api/instinct/items` (several at once, see below) |

The owner picks which texts they want and when. Both GET replies include
`text` (ready to send) and the same information as structured data.

## Finding things

`GET /api/instinct/items?q=dentist` searches titles, notes, locations and
gift notes. Add `&section=<id>` to narrow it, and `&done=true` to include
finished items. Each result has an `id` and its `subtasks`.

When the owner's text could match more than one item, ask them which one
before changing anything.

## Changing things

The examples use the default category ids (`todo`, `travel`, `selfcare`,
`chores`, `shopping`). Use the ids `GET /api/instinct/sections` gives you.

| The owner says | Call |
| --- | --- |
| "Add oat milk to the shopping list" | `POST /api/instinct/items` `{ "section": "shopping", "title": "Oat milk", "category": "groceries" }` |
| "Remind me to call the vet by Friday" | `POST` `{ "section": "todo", "title": "Call the vet", "dueDate": "<Friday's date>" }` |
| "Dentist Tuesday at 10" | `POST` `{ "section": "calendar", "title": "Dentist", "startsAt": "<Tuesday>T10:00:00<offset>" }` |
| "Move my dentist appointment to Friday at 3" | find it, then `PATCH /api/instinct/items/<id>` `{ "startsAt": "<Friday>T15:00:00<offset>" }` |
| "Team call every weekday at 9" | `POST` `{ "section": "calendar", "title": "Team call", "startsAt": "<first day>T09:00:00<offset>", "repeat": { "every": 1, "unit": "week", "days": [1, 2, 3, 4, 5] } }` |
| "Book club the first Thursday of every month at 7" | `POST` `{ "section": "calendar", "title": "Book club", "startsAt": "<first one>T19:00:00<offset>", "repeat": { "every": 1, "unit": "month", "monthDay": { "week": 1, "day": 4 } } }` |
| "Stop repeating book club" | find it, then `PATCH` `{ "repeat": null }` |
| "Remind me to book a haircut every 6 weeks, starting in 3 weeks" | `POST` `{ "section": "selfcare", "title": "Book a haircut", "cadence": { "kind": "every", "count": 6, "unit": "week" }, "dueDate": "<3 weeks from today>" }` |
| "Clean the fridge the last Sunday of every month" | `POST` `{ "section": "chores", "title": "Clean the fridge", "cadence": { "kind": "monthDay", "week": -1, "day": 0 } }` |
| "Exercise 4 times a week" | `POST` `{ "section": "selfcare", "title": "Exercise", "cadence": { "kind": "perWeek", "times": 4 } }` |
| "Clean the bathroom weekly: scrub, mirror, mop" | `POST` `{ "section": "chores", "title": "Clean the bathroom", "cadence": { "kind": "every", "count": 1, "unit": "week" }, "subtasks": [{ "title": "Scrub" }, { "title": "Mirror" }, { "title": "Mop" }] }` |
| "Conference the 11th to the 13th in Austin" | `POST` `{ "section": "calendar", "title": "Conference", "startDate": "<the 11th>", "endDate": "<the 13th>", "location": "Austin" }` |
| "Trip to Denver March 9 to 14" | `POST` `{ "section": "travel", "title": "Denver", "startDate": "<March 9>", "endDate": "<March 14>", "location": "Denver" }` |
| "My flight to Denver is UA 123 on the 9th at 3:46pm" | find the trip, then `PATCH` with its full `flights` list (see below) |
| "Done with the laundry" | find it, then `PATCH /api/instinct/items/<id>` `{ "action": "toggle" }` |
| "Push the car registration to tomorrow" | find it, then `PATCH /api/instinct/items/<id>` `{ "action": "postpone" }` |
| "Delete book club" | confirm with the owner first, then `DELETE /api/instinct/items/<id>` |

Several items at once (for example a week's ingredients):

```
POST /api/instinct/items
{ "items": [
  { "section": "shopping", "title": "Salmon", "category": "groceries" },
  { "section": "shopping", "title": "Quinoa", "category": "groceries" }
] }
```

Always tell the owner what changed in one short line, and pass on any
`error` message instead of guessing.

## The item fields

| Field | Used for |
| --- | --- |
| `section` | Always required: a category `id` from `GET /api/instinct/sections`. |
| `title` | Always required. For `gifts`, the person's name. |
| `notes` | Anything extra |
| `priority` | `low`, `medium` or `high` |
| `dueDate` | Date it is due. On a repeating reminder (with `cadence`), it's when the reminder is **next due**; it's cleared automatically when it's ticked off. |
| `startsAt`, `endsAt`, `location` | Appointments, in **any** category (a booked date and time). |
| `repeat` | Repeating appointments (needs `startsAt`): `{ "every": 2, "unit": "week", "days": [2, 4], "until": "2027-06-01" }`. Unit is `day`, `week`, `month` or `year`. `days` (weekly only) are 0 = Sunday to 6 = Saturday; `[1,2,3,4,5]` is every weekday. For a set weekday each month (monthly only), add `"monthDay": { "week": -1, "day": 0 }`: week is 1 to 4 (first to fourth) or -1 (the last). `until` is optional. Counted from the first `startsAt`. Changing it changes every date in the series. |
| `cadence` | Repeating reminders without a time: `{ "kind": "every", "count": 4, "unit": "week" }` (unit `day`, `week` or `month`; a year is 12 months), `{ "kind": "perWeek", "times": 4 }`, or a set weekday each month `{ "kind": "monthDay", "week": -1, "day": 0 }`. Comes round again counted from when it was last ticked off. |
| `startDate`, `endDate`, `location` | Trips, and all-day or multi-day events in any other category. `endDate` (the last day) is optional. Use these instead of `startsAt` when there's no time. |
| `flights` | Trips only: a list of `{ "airline", "number", "from", "to", "departs", "arrives", "confirmation" }`. `from`, `to` and `departs` are required. Times are the local times on the ticket, like `"2026-11-24T15:46"` (no time zone). Sending the list replaces all of the trip's flights, so include the existing ones. |
| `category` | Shopping: `groceries`, `household` or `wants` |
| `gift` | Gifts: what the gift is |
| `status` | `open` or `done` |
| `subtasks` | `tasks`, `routines` and `trips` items: `[{ "title": "Book hotel" }]`. Sending this list replaces the subtasks, so include existing ones with their `id` to keep them. On a repeating chore, subtasks reset each round: ticking all of them marks it done. |

## Rules Lifely enforces

- `tasks` items need a `priority` or a `dueDate`, unless they have a date
  and time (`startsAt`), dates (`startDate`) or repeat (`cadence`).
- Appointments, events and trips can't be postponed; change their date
  instead.
- Postponing hides an item from Today until tomorrow. It also moves the due
  date to tomorrow if it was due today or earlier, and moves a repeating
  reminder's next due date to tomorrow.
- Use `startsAt` when something is booked for a time. Use `cadence` with
  `dueDate` for "remind me to do this every N weeks".

## If something goes wrong

If Lifely keeps replying with errors that don't make sense, tell the owner.
There's a **Report an issue** link at the bottom of every Lifely page that
emails the template's maker with details.
