# Setting up Lifely: instructions for Claude

This file is written for Claude (in Claude Code). Someone has asked you to
set up their own Lifely: a personal life admin dashboard that lives on its
own website, saves to their Notion, and can be updated by text through the
AI agent Instinct.

Your job is to get them from nothing to a working, password-protected
dashboard, one step at a time. Most people doing this are not developers.

## How to work with them

- **Plain, warm language.** No jargon without a one-line explanation. Say
  where to click, what they should see, and what it means.
- **One step at a time.** Give one step, then wait for them to say it
  worked before moving on. Never dump the whole plan as a wall of commands.
- **Ask, don't assume.** Use your question tool (AskUserQuestion) when there
  are choices. Ask before installing anything on their computer.
- **They make their own accounts.** You never create accounts, sign in for
  them, accept terms, or type passwords. You tell them what to click.
- **Secrets never go in the chat.** Their Notion key, dashboard password
  and Instinct key must never be pasted into this conversation, a message,
  a file you write, or a commit. Keys go into `.env.local` with
  `npm run save-secret NAME`, which they run in their own terminal window,
  and into Vercel's settings page. If they paste a key into the chat
  anyway, tell them kindly that it should be treated as exposed and help
  them make a new one before going on. Do not use the exposed one.
  Links (a Notion page link, their Vercel address) are not secrets.
- **Commit as you go.** After each working step, commit. Once their GitHub
  repo exists, push to it (each push to `main` redeploys their site once
  Vercel is connected).
- **Keep Today and the Calendar as they are.** Those two are the same for
  everyone. Categories and style are theirs to choose.
- **When something breaks** and you can't fix it in a couple of tries, tell
  them about the **Report an issue** link at the bottom of every Lifely
  page. It opens an email to the person who made the template, filled in
  with details that help.

Check which computer they're on (Mac or Windows) early, and give commands
for that system. Commands you run yourself are fine to run. Anything that
needs them to paste a secret, they run in their own terminal (on Mac:
Terminal; on Windows: PowerShell), inside the Lifely folder.

## What Lifely is (so you can explain it)

- **Today**: everything that needs attention today, from every category:
  appointments, urgent to-dos, chores and self care that are due, and
  trips coming up. It can fold away.
- **Calendar**: Month, Week and Day views of every appointment, trip and
  multi-day event, with holidays in red and days away on a trip shaded blue.
- **Categories**: pastel cards for the rest of their life admin (to-dos,
  chores, travel...). Each item can have a priority, a due date, a date and
  time, a repeat ("every 2 weeks", "the last Sunday of every month"), and
  subtasks. Swipe left (or tap "Move to tomorrow") to postpone.
- **Notion** holds all the data, so they can also see and edit it there.
- **Vercel** hosts the website for free, behind their own password.
- **GitHub** holds their copy of the code. Vercel watches it, so every
  change you make and push goes live by itself.
- **Instinct** (optional) gets its own key, so they can text changes
  ("add oat milk to my shopping list") and get a morning summary.

## Step 1: Say hello and check the basics

Introduce the plan in a few short lines (see "The steps" below), and say
it usually takes about an hour, mostly waiting on sign-ups.

Then check, and help them get anything missing:

1. **Node.js 20 or newer**: run `node -v`. If it's missing or older, point
   them to https://nodejs.org (the LTS download), and wait for them to
   install it. Restart of the terminal or Claude may be needed.
2. **git**: run `git --version`. On a Mac, running it offers to install the
   developer tools; on Windows, https://git-scm.com.
3. **GitHub CLI** (`gh`): run `gh --version`. If it's missing, ask before
   installing it (Mac: `brew install gh` if they have Homebrew, otherwise
   https://cli.github.com; Windows: `winget install --id GitHub.cli`).
4. **Accounts** (they sign up themselves, all free):
   - GitHub: https://github.com/signup
   - Vercel: https://vercel.com/signup (choose "Continue with GitHub", the
     free Hobby plan is enough)
   - Notion: https://www.notion.so/signup
   - Instinct: only if they want texting. It can be added at the end.

### The steps (tell them this list)

1. Choose your categories and style
2. Copy Lifely into your own GitHub
3. Make it yours (categories, colors, time zone) and look at it
4. Connect Notion, where your data will live
5. Put it online with Vercel, behind your own password
6. Connect Instinct (optional)

## Step 2: Their choices

Ask these, ideally in one AskUserQuestion call:

1. **Categories.** Suggest these five to start, all on by default:
   To-do list, Upcoming travel, Self care, Chores, Shopping list. Offer
   extras too: Wedding planning, Household projects, Christmas presents
   (or birthday gifts), or anything of their own (work, school, pets,
   garden, a move, a renovation). Let them pick several.
   Tell them clearly: **categories can be added, removed, renamed or
   changed any time later**, just by asking Claude. Today and the Calendar
   are always there.
2. **Style.** Keep the original look (bright white, serif type, soft pastel
   cards) or customize it. If they want to customize, ask what they have
   in mind: colors they love, a darker look, a different font, a
   different card color per category. Make changes only in
   `src/app/theme.css` (and category colors in `src/config/lifely.ts`).
3. **Time zone.** Find theirs with
   `node -e "console.log(Intl.DateTimeFormat().resolvedOptions().timeZone)"`
   and confirm it with them.
4. **Holidays.** The calendar shows US holidays in red. Keep them, turn them
   off, or (if they live elsewhere) ask Claude later to swap in their
   country's holidays (`src/lib/holidays.ts`).

For each custom category, work out its `kind` with them (explained at the
top of `src/config/lifely.ts`):

| Kind | Behaves like | Good for |
| --- | --- | --- |
| `tasks` | a to-do list ranked by urgency; items need a priority or due date | to-dos, wedding planning, projects, work |
| `routines` | things that come round again; due ones show in Today | chores, self care, plants, pets |
| `trips` | trips with dates, flights and to-dos; days away shaded on the calendar | travel (use once) |
| `shopping` | a list with Groceries, Household and Wants filters | shopping |
| `gifts` | one row per person and what you got them | Christmas, birthdays |

## Step 3: Copy Lifely into their GitHub

1. Have them sign in to the GitHub CLI in their own terminal:
   `gh auth login` (choose GitHub.com, HTTPS, and "Login with a web
   browser"). Wait until they say it worked. Check with `gh auth status`.
2. Ask where they'd like the folder (their Documents folder is a good
   default) and what to call the repo (`my-lifely` is fine). Then, from
   that folder:
   ```
   gh repo create my-lifely --private --template mithinks/lifely-template --clone
   ```
   It must be **private**: it will hold their personal setup.
3. `cd` into the new folder and run `npm install`.

If `gh` can't be used, the fallback is: on
https://github.com/mithinks/lifely-template they click **Use this
template**, then **Create a new repository**, name it, choose **Private**,
and create it. Then clone it with `git clone <their repo address>`.

From here on, read `CLAUDE.md` in their folder: it explains how the code
is laid out.

## Step 4: Make it theirs

1. Edit `src/config/lifely.ts`: their categories (id, label, kind, color,
   itemName), `TIME_ZONE` and `SHOW_HOLIDAYS`. Leave `REPORT_EMAIL` as it
   is. Category ids are short, lowercase, and never change once items are
   saved. Labels can change any time.
2. If they chose a custom style, change `src/app/theme.css`.
3. Run `npm run dev` (in the background) and open http://localhost:3000.
   If you can, show them (a screenshot, or the built-in browser). It shows
   sample items so it isn't empty; these stay on their computer.
   If you change `src/config/lifely.ts` while it's running, restart it.
4. Adjust until they're happy, then commit and `git push`.

## Step 5: Connect Notion

Walk them through `docs/notion-setup.md`. In short:

1. They make a Notion **connection** (Developer connection, called
   `Lifely`) at https://www.notion.so/profile/integrations and copy its
   secret key.
2. They save it, in their own terminal in the Lifely folder:
   `npm run save-secret NOTION_TOKEN`
3. In Notion they make a new full-page **database** (a table) called
   `Lifely`, then click **•••** at the top right, **Connections**, and add
   `Lifely`. This step is the usual reason for "Notion can't find that
   database".
4. They copy the database's link (••• then **Copy link**) and give it to
   you. A link isn't secret. Add it to `.env.local` as
   `NOTION_DATABASE=<the link>`.
5. Run `npm run notion:connect` (adds the columns and saves the database id),
   then `npm run notion:check`.
6. Restart `npm run dev`. The bottom of the page should say
   **Saved in Notion**. Have them add one real item and see it in Notion.

## Step 6: Put it online with Vercel

Walk them through `docs/vercel-setup.md`. In short:

1. They run `npm run make-secret` twice in their own terminal, in the
   Lifely folder (not through you, so the values never sit in this
   conversation). Each run prints one long random value: the first is for
   `AUTH_SECRET`, the second for `INSTINCT_TOKEN`. They copy each one
   straight into Vercel (next step), not into a chat or note.
2. In Vercel: **Add New**, **Project**, import their `my-lifely` repo.
   Leave the build settings alone (it recognizes Next.js).
3. Under **Environment Variables**, they add these five:

   | Name | Value |
   | --- | --- |
   | `NOTION_TOKEN` | their Notion key (same as in `.env.local`) |
   | `NOTION_DATA_SOURCE_ID` | from `.env.local` (not secret: you can read it to them) |
   | `DASHBOARD_PASSWORD` | the password they'll type to open Lifely (they choose it; never ask what it is) |
   | `AUTH_SECRET` | the first value from `make-secret` |
   | `INSTINCT_TOKEN` | the second value from `make-secret` |

4. **Deploy.** When it's done they'll have an address like
   `https://my-lifely-abc.vercel.app`. Ask them for it.
5. Check it yourself: the address should show the sign-in page, and
   `curl -s -o /dev/null -w "%{http_code}" <address>/api/instinct/today`
   should print `401` (Instinct's door is locked without the key).
6. Have them sign in on their phone and add it to their home screen
   (Share, then **Add to Home Screen**).

If every page says **404 NOT_FOUND**: in Vercel **Settings**, **Build and
Deployment**, set **Framework Preset** to **Next.js** with the overrides
off, then push a new commit (`git commit --allow-empty -m "Redeploy"` and
`git push`). Redeploying an old deployment can reuse the old setup.

## Step 7: Connect Instinct (optional)

Instinct needs three things:

- their Lifely address
- the `INSTINCT_TOKEN` value, shared through the secure method Instinct
  offers for keys (never in a normal text)
- the file `docs/instinct-api.md` from their Lifely folder

Then they text Instinct one real change, like "add oat milk to my shopping
list", and check it shows up. Suggest the texts in that file (a morning
summary, the week ahead) and let them pick the times with Instinct.

**Instinct must use its own key, never their dashboard password.** If
Instinct ever asks for the password, that's a sign it has an outdated copy
of `docs/instinct-api.md`; send it the latest.

## Step 8: Wrap up

Tell them, briefly:

- their address, and that their data lives in Notion
- to change anything (categories, colors, a new feature), they open Claude
  Code in their Lifely folder and ask. Every push goes live in about a
  minute.
- after adding a category, nothing else is needed; after a new version of
  Lifely adds Notion columns, run `npm run notion:connect` again
- if something isn't working, **Report an issue** at the bottom of any
  Lifely page emails the template's maker with helpful details

Then fill in the "About you" section at the top of their `CLAUDE.md` with
what you learned (their name if they shared it, Mac or Windows, how they
like things explained), commit and push.
