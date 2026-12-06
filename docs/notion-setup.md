# Connecting Lifely to Notion

Lifely saves everything in a Notion database of your own. You make a
connection in Notion (which gives you a secret key), make a database, and
let the connection see it.

Your Notion key is a password. Keep it out of chats and messages, including
with Claude and Instinct. It only goes in the `.env.local` file on your
computer and in Vercel's settings. While you set up, it's fine to keep it
in a private note on your own computer, since you'll paste it twice (here
and in Vercel). Delete the note once Vercel works. If it ever ends up somewhere it
shouldn't, make a new one in Notion and replace it everywhere.

## 1. Make a connection for Lifely

1. Go to **https://www.notion.so/profile/integrations** (or Notion
   **Settings**, then **Connections**).
2. Make a new connection. If Notion asks what kind, choose
   **Developer connection** (not Custom MCP connection).
3. Name it `Lifely` and pick your workspace. Save.
4. If it asks for capabilities, make sure **Read content**,
   **Update content** and **Insert content** are on. Save.
5. Find the connection's secret (it starts with `ntn_`). **Show**, then
   **Copy**, and paste it into a private note on your computer for now.

Notion renames these screens from time to time. If yours look different,
the thing you want is a connection that gives you a secret key.

## 2. Save the key on your computer

In your own terminal (Mac: Terminal; Windows: PowerShell), inside your
Lifely folder, run:

```
npm run save-secret NOTION_TOKEN
```

Paste the key when asked (nothing shows while you paste, on purpose) and
press Enter. It says **Saved**.

## 3. Make your database and let Lifely see it

1. In Notion, make a new page called `Lifely` and turn it into a
   **Database**, as a **Table**. (Or: **+ New page**, then pick
   **Database** in the list of page types.)
2. Open the database, click **•••** at the top right, then
   **Connections** (or **Add connections**), search for **Lifely** and
   confirm.
3. Click **•••** again, then **Copy link**, and give the link to Claude.
   A link isn't a secret.

If the connection can't see the database, step 2 is the usual reason. If
Lifely doesn't appear in the search, the connection was made in a
different workspace.

## 4. Connect

Claude adds the link to `.env.local` as `NOTION_DATABASE`, then runs:

```
npm run notion:connect
npm run notion:check
```

`notion:connect` adds the columns Lifely needs, renames the first column
to **Title**, and saves the database's id. It's safe to run again later: it
only adds columns that are missing.

Restart Lifely (`npm run dev`). The bottom of the page should say
**Saved in Notion**.

Optional: `npm run notion:import` copies the sample items (and anything
you added before Notion) into the empty database.

## Editing in Notion directly

You can also add or change rows in the Notion table. Lifely reads Notion
fresh every time. A few columns follow a pattern:

- **Section**: `calendar`, or one of your category ids (see
  `src/config/lifely.ts`). Rows without a Section or Title are ignored.
- **Repeats**: `every 2 weeks`, `every other day`, `every 6 months`,
  `4 per week`, `last sunday of every month`, `first monday of every month`
- **Done**: tick when finished (for gifts, tick when you have the gift)
- **Starts at** / **Ends at**: appointments, with a time
- **Appointment repeats**: `every week`, `every weekday`,
  `every week on mon, wed`, `every 2 weeks`, `monthly`,
  `every year until 2027-06-01`, `last sunday of every month`,
  `second tuesday of every 2 months` (counted from Starts at)
- **Flights** (trips): one flight per line, as
  `airline | number | from | to | departs | arrives | confirmation`, for
  example `Alaska | AS 123 | SFO | PDX | 2026-11-25 08:00 | 2026-11-25 09:45 | ABC123`.
  From, to and departs are needed; the rest can be blank. Times are the
  local times on the ticket.
- **Trip start** / **Trip end**: dates only, for trips and for all-day or
  multi-day events in any category
- **Parent ID**, **Order** and **Done dates** are managed by Lifely. Best
  left alone.
