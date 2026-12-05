# Lifely

A personal life admin dashboard you own: **Today** (everything that needs
you today), a **Calendar** (month, week and day, with holidays and travel
days marked), and pastel cards for the categories you choose: to-dos,
travel, self care, chores, a shopping list, wedding planning, gifts, or
anything else.

- Your data lives in **your own Notion**, so you can see and edit it there too.
- It runs on **your own Vercel** website, behind your own password, and
  works on your phone.
- **Instinct** can update it by text and send you a morning summary.
- Repeats like "every 2 weeks", "4 times a week" or "the last Sunday of
  every month", subtasks, flights on trips, multi-day events, and swipe to
  postpone.

## Set it up with Claude

You don't need to know how to code. You'll need:

- **Claude Code** (in the Claude desktop app or the terminal)
- free accounts on **GitHub**, **Vercel** and **Notion**
- **Instinct**, if you'd like to text your dashboard (optional)

Open Claude Code in an empty folder (your Documents folder is fine) and
paste this:

```
I'd like to set up my own Lifely dashboard. Please read the setup
instructions at
https://raw.githubusercontent.com/mithinks/lifely-template/main/SETUP.md
and follow them with me one step at a time. Ask me what you need to know
along the way, and never ask me to paste passwords or secret keys into
this chat.
```

Claude will check what you have, ask which categories and style you'd
like, and walk you through each step. It takes about an hour.

## Already set up?

Open Claude Code in your Lifely folder and ask for what you want: a new
category, different colors, a new feature. Every change Claude pushes goes
live in about a minute. `CLAUDE.md` tells Claude how everything fits
together.

## Something not working?

Tap **Report an issue** at the bottom of any Lifely page. It opens an email
to me, already filled in with details that help me troubleshoot. Nothing
is sent until you press Send.

## What's in here

- `SETUP.md`: step-by-step setup instructions, written for Claude
- `src/config/lifely.ts`: your categories, time zone and holidays
- `src/app/theme.css`: every color and font
- `docs/notion-setup.md`, `docs/vercel-setup.md`: the Notion and Vercel steps
- `docs/instinct-api.md`: the guide to give Instinct
