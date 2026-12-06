# Setting up Lifely: instructions for Claude

This file is written for Claude (in Claude Code). Someone has asked you to
set up their own Lifely: a personal life admin dashboard that lives on its
own website, saves to their Notion, and can be updated by text through the
AI agent Instinct.

Your job is to get them from nothing to a working, password-protected
dashboard, one step at a time. Most people doing this are not developers.
Setup usually takes 45 minutes to an hour, less for people who have done
this kind of thing before.

## How to work with them

- **Match their experience.** In Step 1 you ask how comfortable they are
  with code. For beginners, keep every message **short**: one step, two or
  three sentences, exactly where to click, what they should see. No
  background unless they ask. For experienced people, you can group steps
  and skip the hand-holding.
- **One step at a time.** Give one step, then wait for them to say it
  worked before moving on. Never dump the whole plan as a wall of commands.
- **Ask, don't assume.** Use your question tool (AskUserQuestion) when there
  are choices. Ask before installing anything on their computer.
- **They make their own accounts.** You never create accounts, sign in for
  them, accept terms, or type passwords. You tell them what to click.
- **Nothing needs downloading.** Don't ask them to download files or save
  anything to their Desktop. You make the Lifely folder for them and
  everything they need is in it.
- **Secrets never go in the chat.** Their Notion key, dashboard password
  and Instinct key must never be pasted into this conversation, a message,
  a file you write, or a commit. If they paste a key into the chat anyway,
  tell them kindly that it should be treated as exposed and help them make
  a new one before going on. Do not use the exposed one. Links (a Notion
  page link, their Vercel address) are not secrets.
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
for that system. Run commands yourself whenever you can. The only things
they need to do themselves are the ones involving a secret.

### About the terminal

A few steps ask them to type into a **terminal** (on Mac: the **Terminal**
app; on Windows: **PowerShell**), so that secret keys go straight into
their Lifely folder without passing through this chat. For people without
a technical background this can feel intimidating. Say so up front, once,
and reassure them:

- It's just a window where you type one line and press Enter. You'll give
  them the exact line to copy, and tell them what they should see.
- Nothing they paste there is shared with anyone.
- How to open it: Mac, press Cmd+Space, type `Terminal`, press Enter.
  Windows, press the Start button, type `PowerShell`, press Enter. Then
  you give them a `cd` line to get into the Lifely folder.

If they'd rather not use the terminal, offer this instead for saving a key
on their computer: you create an empty `.env.local` file in the Lifely
folder and open it for them (Mac: `open -e .env.local`; Windows:
`notepad .env.local`). They paste `NAME=value` on its own line, save and
close it. You never read the file's contents back; to check it, use
`npm run notion:check`, which doesn't print the key.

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

Keep this first message short. Say hello, say this takes about 45 minutes
to an hour, and ask (one AskUserQuestion call):

1. **Accounts.** "Have you made these free accounts yet?"
   - **GitHub**: https://github.com/signup
   - **Vercel**: https://vercel.com/signup, choosing **Continue with
     GitHub** (the free Hobby plan is enough)
   - **Notion**: https://www.notion.so/signup. Just sign up for now; they
     don't need to make any connections yet. You'll do that together.
   - **Instinct** (optional, for texting): an app on their phone. It's
     invite only; there's an invite link in Step 7.
   If any are missing, give them the links above in that order and wait
   until they say they're done.
2. **Experience.** "How comfortable are you with code and the terminal?"
   Options: Never used them / A little / Comfortable. Adjust how much you
   explain from here on (see "Match their experience" above).
3. **Mac or Windows.**

Then give a tip, in one or two sentences: put Claude on one half of the
screen and their browser on the other half, so they can follow along while
they click. (Mac: hover over the green button at the top left of a window.
Windows: drag a window to the side of the screen, or press Windows key +
left or right arrow.) Some pages are easier full screen; that's fine too.

Then share the plan, briefly:

1. Choose your categories and style
2. Copy Lifely into your own GitHub
3. Make it yours (categories, colors, time zone) and look at it
4. Connect Notion, where your data will live
5. Put it online with Vercel, behind your own password
6. Connect Instinct (optional)

Then check the tools on their computer, running each check yourself, and
help them get anything missing:

1. **Node.js 20 or newer**: `node -v`. If it's missing or older, point
   them to https://nodejs.org (the LTS download) and wait for them to
   install it. They may need to restart Claude afterwards.
2. **git**: `git --version`. On a Mac, running it offers to install the
   developer tools; on Windows, https://git-scm.com.
3. **GitHub CLI** (`gh`), the tool that lets you talk to GitHub for them:
   `gh --version`. If it's missing, ask before installing it (Mac:
   `brew install gh` if they have Homebrew, otherwise
   https://cli.github.com; Windows: `winget install --id GitHub.cli`).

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

## Step 3: Connect GitHub and copy Lifely into it

Explain in a sentence: a GitHub **repository** ("repo") is a folder of code
that lives in their GitHub account. Theirs will be **private**, so only
they can see it. It holds their copy of Lifely, and Vercel builds their
website from it.

### 3a. Connect GitHub to Claude

What Lifely needs is the GitHub CLI signed in on their computer. Have them
run this in their own terminal (see "About the terminal"):

```
gh auth login
```

Tell them what to pick: **GitHub.com**, then **HTTPS**, then **Yes** (to
sign in to git too), then **Login with a web browser**. It shows a short
code: they copy it, press Enter, a browser page opens, they paste the code
and click **Authorize**. Wait until they say it worked, then check with
`gh auth status`.

Be clear about one thing that confuses people: the Claude app may also
offer to connect GitHub or install the **Claude GitHub app** (a page on
github.com asking to install "Claude" on their account). **That isn't
needed for Lifely**, which uses the sign-in above. If they've already
installed it, that's fine; leave it. If they want it later, they should
choose **Only select repositories** and pick their Lifely repo, not
"All repositories".

### 3b. Make their private repo from the template

1. Ask what to call it. Suggest `lifely-` plus their first name or a
   nickname, like `lifely-sam`. The name becomes part of their website
   address on Vercel, and common names like `my-lifely` are often taken
   there, so something a bit more personal works better. Lowercase,
   hyphens instead of spaces.
2. Make the folder in their Documents folder (or wherever they prefer),
   from there:
   ```
   gh repo create <name> --private --template mithinks/lifely-template --clone
   ```
   It must be **private**: it will hold their personal setup.
3. Tell them they can see it at `https://github.com/<their username>/<name>`,
   with a **Private** label next to the name.
4. `cd` into the new folder and run `npm install`.

**If `gh` won't work**, they can make it on the website instead. Walk them
through it one click at a time:

1. Go to https://github.com/mithinks/lifely-template
2. Click the green **Use this template** button (top right), then
   **Create a new repository**.
3. **Owner**: their own username. **Repository name**: the name you agreed.
4. Choose **Private** (not Public). This matters.
5. Click **Create repository**.
6. Copy the address from their browser's address bar and give it to you.
   You then run `git clone <address>` in their Documents folder, and
   `npm install` inside it.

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
   secret key (it starts with `ntn_`).
2. **Always tell them this, in the same message where they copy the key,
   even if they seem to know already:** "Paste this key into a private
   note on your computer (Notes on a Mac, Notepad on Windows) and keep it
   there for now. You'll need it again when we put Lifely online in
   Vercel. Don't paste it here in the chat. We'll delete the note at the
   end." Wait for them to say they've saved it before moving on.
3. They save it on their computer, in their own terminal in the Lifely
   folder:
   ```
   npm run save-secret NOTION_TOKEN
   ```
   They paste the key when asked (nothing shows while pasting, on purpose)
   and press Enter. (Or the text-file way from "About the terminal".)
4. In Notion they make a new full-page **database** (a table) called
   `Lifely`, then click **•••** at the top right, **Connections**, and add
   `Lifely`. This step is the usual reason for "Notion can't find that
   database".
5. They copy the database's link (••• then **Copy link**) and give it to
   you. A link isn't secret. Add it to `.env.local` as
   `NOTION_DATABASE=<the link>`.
6. Run `npm run notion:connect` (adds the columns and saves the database id),
   then `npm run notion:check`.
7. Restart `npm run dev`. The bottom of the page should say
   **Saved in Notion**. Have them add one real item and see it in Notion.

## Step 6: Put it online with Vercel

Walk them through `docs/vercel-setup.md`. In short:

1. **Import.** In Vercel: **Add New**, **Project**, find their Lifely repo
   in the list and click **Import**. If the repo isn't listed, click
   **Adjust GitHub App Permissions** (or "Configure GitHub App") and give
   Vercel access to that repo. Leave the build settings alone (Vercel
   recognizes Next.js). The **Project Name** becomes their address
   (`<project name>.vercel.app`); if Vercel says it's taken, add something
   personal.
2. **Environment Variables.** Before clicking Deploy, open
   **Environment Variables** on the same page. They add five, one at a
   time (Name on the left, Value on the right). Go through them in this
   order, one message each for beginners:

   1. `NOTION_TOKEN`: the Notion key from their note. If they didn't
      keep it, they can copy it again: Notion's connections page
      (https://www.notion.so/profile/integrations), click **Lifely**, then
      **Show** and **Copy** next to the secret.
   2. `NOTION_DATA_SOURCE_ID`: from `.env.local`. It isn't secret; read
      it to them.
   3. `DASHBOARD_PASSWORD`: a password they make up, which they'll type to
      open Lifely. Never ask what it is.
   4. and 5. `AUTH_SECRET` and `INSTINCT_TOKEN`: have them run this **once**
      in their own terminal, in the Lifely folder:
      ```
      npm run make-secret
      ```
      It prints both values, each labeled with its name. They copy each
      value into Vercel next to the matching name. Tell them clearly:
      **this is the only time they make these.** They don't need to
      write the Instinct one down; in Step 7 they'll copy it back out of
      Vercel.

3. **Deploy.** When it's done they'll have an address like
   `https://lifely-sam.vercel.app`. Ask them for it.
4. Check it yourself: the address should show the sign-in page, and
   `curl -s -o /dev/null -w "%{http_code}" <address>/api/instinct/today`
   should print `401` (Instinct's door is locked without the key).
5. Have them sign in on their phone and add it to their home screen
   (iPhone: Share, then **Add to Home Screen**; Android: the ⋮ menu, then
   **Add to Home screen**).
6. Remind them to delete the note with their Notion key.

If every page says **404 NOT_FOUND**: in Vercel **Settings**, **Build and
Deployment**, set **Framework Preset** to **Next.js** with the overrides
off, then push a new commit (`git commit --allow-empty -m "Redeploy"` and
`git push`). Redeploying an old deployment can reuse the old setup.

If they deployed before adding the variables: add them under **Settings**,
**Environment Variables**, then push a new commit the same way.

## Step 7: Connect Instinct (optional)

Instinct is an AI assistant you text. It's **invite only**. If they don't
have it yet, they can sign up on their phone with this invite link:

https://tap.instinct.com/s/jhy4ghiwpyhirx5jxqg6wj4qzi

Invites are limited. If that link says it's used up, they can ask for an
invite in the comments of the Substack post they found this on, or skip
Instinct for now: everything else works without it, and you can come back
to this step any time.

Instinct needs three things:

1. **Their Lifely address.**
2. **The Instinct key.** They get it from Vercel: their project,
   **Settings**, **Environment Variables**, click the eye icon (or ⋯ then
   **Edit**) next to `INSTINCT_TOKEN`, and copy it. They give it to
   Instinct through the secure way Instinct offers for keys or passwords,
   not in a normal text if Instinct has a safer option.
3. **The instructions file**, `docs/instinct-api.md`. They don't need to
   download anything: open it in their GitHub repo in the browser
   (`https://github.com/<username>/<repo>/blob/main/docs/instinct-api.md`),
   click the **Copy raw file** button (two overlapping squares, top right
   of the file), and paste it to Instinct. Or you can copy it to their
   clipboard for them (Mac: `pbcopy < docs/instinct-api.md`; Windows:
   `Get-Content docs/instinct-api.md -Raw | Set-Clipboard`).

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
- Lifely keeps running without Claude. They only need Claude again when
  they want to change something.
- after a new version of Lifely adds Notion columns, run
  `npm run notion:connect` again
- if something isn't working, **Report an issue** at the bottom of any
  Lifely page emails the template's maker with helpful details

Then fill in the "About you" section at the top of their `CLAUDE.md` with
what you learned (their name if they shared it, Mac or Windows, how
comfortable they are with code, how they like things explained), commit
and push.
