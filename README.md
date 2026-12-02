# Ease

**Ease — big days, bite-sized**

**Live app: https://ease2026.vercel.app**

- GitHub repo: https://github.com/nicoleanca/ease
- Vercel project: https://vercel.com/nicoles-projects-9ab3c94b/ease2026

Ease is a calm personal planner that eases mental load and keeps you organised, turning big daunting days and goals into bite-sized steps, so you get time back, feel inspired, and empowered.

> Built with Muse, Meta's personal AI agent, as a planning and building partner — from the first idea, through naming and branding, to the live app.

## What it does (v2)

- **Warm Minimal design** — warm cream background, sage green actions, soft pastel accents, built with Tailwind CSS + shadcn/ui. A handwritten "ease" logo (lowercase) in the Sacramento font writes itself once when the page first loads, then stays still.
- **Life tabs, each in its own colour, on the right of the calendar** — All, Work, Sport, Health, Creative, Holiday, Personal events, Cora, Birthdays, Chores, and Other. Each tile is coloured for its area (soft area background, area-coloured border and dot, dark text so it stays readable), so the colour is carried by the tiles themselves — there is no separate colour legend under the calendar. On desktop the tiles sit in a vertical column on the right-hand side of the calendar; on a phone they sit below the calendar as a horizontal scroll row, since a side column won't fit. Tap a tile and the week, Today, tasks and goals filter to just that part of life. Everything is user-inputted — no hardcoded tasks or goals. The colour-coded dots on the calendar days themselves stay.
- **Every task has an area** — Work, Sport, Health, Creative, Holiday, Personal events, Cora, Birthdays, Chores or Other. No uncategorised tasks: when you add a task you pick its area (it defaults to the tab you have open), and an old task with no area is flagged "Needs an area". Tasks that don't fit anywhere go under Other.
- **Birthdays** — a tab next to Cora for loved ones' birthdays, imported from Apple Calendar. Add a name and a date in Add and it comes back every year: a 🎂 marker on the week strip and the month calendar, listed under the Birthdays tab and in Today when it falls inside the selected Today / Week / Month period. The Birthdays section only appears on a day that actually is someone's birthday — no empty state, no "no birthdays yet" text. Birthdays are events with area "Birthdays", stored in the `events` table (marked `is_birthday`), so running `supabase/schema.sql` again adds the new column.
- **Calendar first — the focal point** — the calendar sits at the very top of the home page, above Today, Tasks, Notes and Goals, with the life-area tiles in a column on its right on desktop (below it as a scroll row on a phone). **Today / Week / Month toggle** next to the calendar heading switches between the three views, in that order, and defaults to Today. **Week** is a tall week grid — the hours of the day listed down the left (06:00–23:00), one column per day, with timed events placed at their time in their day's column, so the week view is much taller and is the main focus on the page. On a phone the grid scrolls sideways, keeping the hours visible. Left/right arrows move between past, present and future weeks, and tapping a day jumps to its Today timeline. **Month** is the whole-month calendar, colour-coded the same way, with its own month arrows and the selected day highlighted. Only one view is shown at a time.
- **Day timeline, 08:00–22:00, no arrows** — **Today** is the day-timeline view: the selected day is a tall vertical timeline, one row per hour, showing the whole day from 08:00 to 22:00 in one view — no up/down arrows to move a window. On desktop the full 08:00–22:00 range shows with no scroll; on a small phone the timeline card scrolls vertically only if the 14 hours genuinely don't fit. There is a "now" line when it is today and now is inside 08:00–22:00. Timed things before 08:00 or at/after 22:00 are not hidden — they show as chips above ("Before 08:00") or below ("After 22:00") the timeline. **Week** is the week grid, **Month** is the whole-month grid; picking a day in either jumps to its Today timeline. There is no separate "Today" button under the calendar — Today lives only in the toggle. Most events have a time and show at that time, with their title, area colour and time; events that overlap sit side by side, never hidden behind each other. Birthdays are all-day — they get a 🎂 chip above the timeline, not a time slot.
- **All-day bars at the top of the day** — like Outlook all-day meetings: a solid coloured bar across the top of the day. A Romanian public holiday gets a labelled bar ("Romanian National Day — public holiday"), and an all-day event gets a bar in its tile's colour (e.g. "London", my holiday 27 Nov – 6 Dec, a bar on every day of the trip). The bars show at the top of the Today timeline, across the top of each day column in the Week grid, and in the Month cells.
- **Tasks — plain beige, a line under each row** — titled only "Tasks", after the calendar and tiles. Plain beige, like the other sections — no yellow, no ruled background. One task per row, with a simple line under each row. Only the circle and the task text show by default — the drag handle, ↑ / ↓, edit and delete appear on hover or keyboard focus, and are always visible on touch devices, so the list looks cleaner. A little circle at the start of each row ticks the task off and crosses it through. Each row is coloured by its tile (a coloured edge on the row). Tap the text to edit it right on the row, tap × to delete it, and the last row is a "+" to add a new task (area required, defaulting to the open tile) — the "+" sits in exactly the same column as the tick circles above it. Drag rows by the handle to reorder them, or use the ↑ / ↓ buttons — the order is saved. The ✎ edit control at the end of a row opens a fuller edit panel for that task: due date, time, duration, area and follow-on. The list follows what is selected: Today shows the selected day's tasks, Week shows the whole week grouped by day, Month shows the whole month grouped by day. It respects the coloured tile selected, and recurring tasks are ticked off per day. In the Week view a task can be moved to another day of the week: hover (or focus) the row and pick a day from the "Move to…" dropdown, or drag the row onto a row under another day — the task moves there at once and the new day is saved to Supabase, so it stays there after a refresh. Recurring tasks repeat every day, so they can't be moved one day at a time — change the date in Edit to move the whole series.
- **Notes** — titled only "Notes", beside Tasks: Tasks takes 60% of the width, Notes 40%, side by side; on a phone they stack, Tasks first. One big free area to write random thoughts in, saved as you type — but it is **per day**: it shows the selected day's note, and what is written there is saved for that day. Change the day and it shows that day's note. No titled cards, no add/edit/delete per note, and no area: Notes are not tied to any tile.
- **Goals belong to a tile too** — every goal belongs to one life-area tile, just like a task: it shows with its tile's colour, the Goals section filters by the selected tile, and adding a goal in Add requires an area, defaulting to the open tile. Each goal also has an area dropdown, so I can move it to another tile, and I can reorder goals by drag and drop (or ↑ / ↓). Long-term / Short-term split stays.
- **Timed vs untimed** — a task or event with a time shows on the timeline; one with no set time never gets forced onto it — it stays in Today under "No set time" and in the task list under the calendar, marked "No set time".
- **Recurring tasks, with a duration and a follow-on** — a task can repeat one-off, daily or weekly, with an optional time and a duration. The example in the design is walking Cora: about 15 minutes in the morning and 30 minutes in the evening, and she is always fed right after the walk — so each walk is a daily task with its own time and duration, and a "Then …" follow-on ("Feed Cora") that shows right under it on the timeline and in Today. Recurring instances show on the timeline / in Today on every day they fall, with a ↻ marker, and are ticked off per day — ticking off today's walk does not tick off tomorrow's. This is one field, not two: chores' old `frequency` and the new `recurrence` are the same value.
- **Work is a line, not a block** — Work, 9:00–18:00, is just a thin sage-green line on the right edge of the timeline, with no writing on it. It appears on weekdays almost every week, except on Romanian public holidays (1–2 Jan, 6–7 Jan, Easter Monday, 1 May, 1 Jun, Whit Monday, 15 Aug, 30 Nov, 1 Dec, 25–26 Dec) and on my own holidays (a day with a Holiday-area event). Other events during 9:00–18:00 still show on the timeline, in front of the line.
- **Today, in one small tile** — compact, right under the calendar and above Tasks and Notes, and it follows the period selected above: Today shows only today's events, birthdays and todos; Week shows only that week's, grouped by day; Month shows only that month's, grouped by day — nothing from outside the selected period, and days with nothing on them are left out so the tile stays small. Timed items as a short list (time, area colour, title — tick a task off right there), untimed items after them, all-day bars on top when there is one, and the progress ring, "x of y done" counter and streak kept small — the counts follow the selected period too. Gamified the Atomic Habits way: after every bite-sized task you get a small reward prompt — for example, walk Cora after a task you didn't enjoy — so finishing a step trains your brain to do more. "See the full day timeline, 08:00–22:00" (Today view only) switches the calendar above to its Today view, where the full tall timeline lives.
- **Chores is a life-area tab** — not a separate tile. Tap Chores and the week, Today, tasks and goals filter to household chores for the Apartment goal: reorganising, redecorating, keeping it tidy. Add a chore with how often it happens (daily / weekly / one-off), tick it off, and get the same small Atomic Habits reward as a task. Chores are tasks with area "Chores", stored in the `tasks` table (marked `is_chore`), so running `supabase/schema.sql` again adds the two new columns.
- **Goals, long-term and short-term** — progress bars, a slider to update progress, and a next step for each goal. The next step is a dropdown over the tasks linked to the goal, grouped into Past (done), Current and Future (to do) — picking one makes it the current next step. Tasks can be linked to a goal from the goal card or from a task's fuller edit panel. Add a goal in Add, with its area and term.
- **Add — one big section for adding things** — titled only "Add", at the bottom of the page after Goals — a collapsible dropdown, closed by default. First pick what you're adding — Event, Birthday, Goal or Holiday — then one question per step (what, which day, what time, which tile…), then Save. The add forms that used to be scattered in Today (add an event, add a birthday) and in Goals (add a goal) live here now, and only here — Today keeps its timeline, events list, to-dos and progress, with no add forms in it. A holiday is a multi-day, all-day event (e.g. London, 27 Nov – 6 Dec), so it shows as an all-day bar on every day in its span. Tasks and Notes are not in Add: Tasks has its own "+" row and Notes is its own free area.
- **Modular home page** — Calendar (with the tiles beside it), Today, Tasks and Notes side by side, Goals and Add are separate sections, in that order, built so they can be reordered, hidden and customised later. Chores is a life-area tab, not a section.

Data is saved in Supabase (hosted Postgres) so it stays in sync across phone and laptop. If Supabase isn't configured yet, the app falls back to saving on the device only, and says so on screen.

## How I built this

The short version — the full, dated story is in the [Build journal](#build-journal) below.

I started with an idea on **1 December 2026**: a very basic planner of my own, to keep track of what I do, what I need to do, and my goals — with room to grow later with agents. I planned first, analysed the plan, reached a conclusion, then took action.

I named it **Ease** — making big, daunting tasks easier to digest by splitting them up — with the tagline **"Ease — big days, bite-sized"** I created the public GitHub repo [nicoleanca/ease](https://github.com/nicoleanca/ease) on 1 December 2026, the Vercel project `ease2026`, and a Supabase project (`ease`, Central EU / Frankfurt, project ref `vupxmqlqnfplcjwvpygf`) for hosted Postgres storage. I built it with **Muse**, Meta's personal AI agent, as my planning and building partner.

- **v1 — 1 December 2026:** Next.js + Supabase, week strip on top, Today in depth below, tasks and goals. It went live at https://ease2026.vercel.app the same day.
- **v2 — 1 December 2026:** the Warm Minimal redesign — Tailwind CSS + shadcn/ui, warm cream with sage, a handwritten "ease" logo (lowercase) that writes itself once on first load, modular sections, life tabs, a Week / Month toggle, and a gamified Today tile.
- **v2.1 — 1 December 2026:** Chores as a life-area tab, every task needing an area, the Week / Month toggle, Apartment moved under Chores, and an Other tab for tasks that fit nowhere else.

Two honest fixes from the build: Vercel was first connected to the wrong repo (`nicoleanca/ease2026`) and to a static-site preset, so the first deployment failed with "No Output Directory named 'public' found". I fixed it by reconnecting Vercel to `nicoleanca/ease` and adding `vercel.json` with `{"framework": "nextjs"}`. And the live goal was renamed from "Grandparents' apartment" to "Apartment" with a SQL `UPDATE`, because re-running `schema.sql` does not overwrite existing rows.

## How to use it

### On your phone

Open the live app in Safari — https://ease2026.vercel.app — then Share → Add to Home Screen, to use it like an app. Ease is mobile-first and responsive: it is designed to be nice on a phone as well as on desktop, because that is mainly how I use it — phone and work laptop.

### Life tabs

Tap a tile and the week, Today, tasks and goals filter to just that part of life. Each tile is in its area colour — soft area background, area-coloured border and dot, dark text for contrast — so there is no separate colour legend under the calendar; the tiles carry the colour, and the dots on the calendar days stay. On desktop the tiles are in a vertical column on the right-hand side of the calendar; on a phone they sit below the calendar as a horizontal scroll row.

**All, Work, Sport, Health, Creative, Holiday, Personal events, Cora, Birthdays, Chores, Other.**

- **Work** — my Oracle work, 9:00–18:00 on weekdays, shown as a thin line on the right of the day timeline (no text), except on Romanian public holidays and my own holidays.
- **Sport** — running, sport, ballet.
- **Creative** — pottery, painting, embroidery, bead bracelets, keychains, tiles.
- **Holiday** — trips and travel.
- **Personal events** — personal life and events.
- **Cora** — my dog.
- **Birthdays** — loved ones' birthdays, recurring every year.
- **Chores** — household chores for the Apartment goal.
- **Other** — tasks that don't fit in any of the categories.

Everything is user-inputted. There are no preset tasks — only clearly-labelled sample goals to start from, which I can edit or delete.

### Calendar — the focal point

The calendar comes first on the home page, above Today and Goals, with the life-area tiles in a column on its right on desktop (below it as a scroll row on a phone). At the top, next to the calendar heading, a **Today / Week / Month** toggle switches between the three views, in that order, and defaults to Today. **Today** is the day timeline for the selected day: 08:00–22:00, one row per hour, the whole day shown in one view — no up/down arrows. On desktop the full range shows with no scroll; on a small phone the timeline card scrolls vertically only if the 14 hours genuinely don't fit. There is a "now" line when it is today and now is inside 08:00–22:00. Timed things before 08:00 or at/after 22:00 show as chips above or below the timeline, never hidden. **Week** is a tall week grid: the hours of the day listed down the left (06:00–23:00), one column per day, with timed events placed at their time in their day's column — much taller than the old week strip, so the week view is the main focus on the page. On a phone the grid scrolls sideways, keeping the hours visible. Left/right arrows move between past, present and future weeks. **Month** is the whole-month calendar, colour-coded the same way, with its own month arrows and the selected day highlighted. Picking a day in Week or Month jumps to its Today timeline. Only one view is shown at a time, and there is no separate "Today" button under the calendar — Today lives only in the toggle. Events and tasks with a time show at their time, with title, area colour and time; overlapping ones sit side by side. Birthdays are all-day and get a 🎂 chip above the timeline.

Under the calendar and tiles, the **Tasks** list follows the view: Today lists the selected day's tasks, Week lists the whole week grouped by day, Month lists the whole month grouped by day — filtered by the coloured tile selected. Tap a circle to tick a task off, tap its text to edit it, drag it by the handle (or use ↑ / ↓) to reorder it, and tap "+" on the last row to add one. In the Week view, move a task to another day of the week with the "Move to…" dropdown on the row (hover or focus, always visible on touch), or drag it onto a row under another day — the move is saved, so the task stays on its new day after a refresh.

**Work** is a thin sage line on the right edge of the timeline, 9:00–18:00, with no writing on it. It shows on weekdays, except on Romanian public holidays and on days I have a Holiday-area event (my own holiday). Events during work hours still show on the timeline, in front of the line.

### Today

Today is one small tile, right under the calendar and above Tasks and Notes — and it follows the period selected in the calendar toggle above: Today shows only today's events, birthdays and todos; Week shows only that week's, grouped by day; Month shows only that month's, grouped by day. Nothing from outside the selected period appears, and days with nothing on them are left out, so the tile stays small. A compact list — timed items first (time, area colour, title), untimed items after them, all-day bars on top when there is one — with a small progress ring, an "x of y done" counter and a streak, all counting the selected period. Tick a task off and you get a small reward prompt — Atomic Habits style: reward yourself after every bite-sized task, for example walk Cora after a task you didn't enjoy — so finishing a step trains your brain to do more. The full 08:00–22:00 day timeline lives in the calendar's Today view above; "See the full day timeline, 08:00–22:00" in the tile (Today view only) switches to it. Nothing without a time is forced onto the timeline.

### Adding a task

Every task belongs to one life area. When you add a task you must pick its area — it defaults to the tab you have open — and tasks that don't fit anywhere go under **Other**. An old task with no area is flagged "Needs an area". On the Tasks list, tap a task's text to edit it right there, tap × to delete it, and tap "+" on the last row to add a new one. Drag rows by the handle (or use ↑ / ↓) to reorder them — the order is saved. You can also give a task a **time** (optional — with a time it shows on the day timeline at that time; without one it stays under "No set time"), a **duration** in minutes, a **repeat** — one-off, daily or weekly — and a **"Then …"** follow-on for the step right after it. The example is walking Cora twice a day: 15 min in the morning and 30 min in the evening, then feed her right after the walk. Recurring tasks are ticked off per day, with a ↻ marker. Chores are tasks with area "Chores": add a chore with how often it happens (daily / weekly / one-off), tick it off, and get the same small reward as a task. Repeat is one field for every task, chores included — there is no separate chores frequency system.

### Add

One big section, titled only "Add", at the bottom of the page after Goals — a collapsible dropdown, closed by default — the one place to add anything that needs inputting, aside from tasks (Tasks has its own "+" row) and notes (Notes is its own free area). Pick what you're adding — **Event**, **Birthday**, **Goal** or **Holiday** — then go through it one step at a time, one question per step, then Save. An event asks what, which day, what time (optional) and which tile. A birthday asks whose and when. A goal asks what it is, a first small step (optional), which tile and long-term or short-term. A holiday asks where, first day off and last day off — it becomes a multi-day, all-day event, so it shows as an all-day bar on every day of the trip and the Work line is off for the whole time.

### Adding a birthday

In Add, pick **Birthday** and add a loved one's name and their birthday date. Only the day and month repeat, every year — pick any year in the date field, or the birth year if you know it. Birthdays show as a 🎂 marker on the week strip and the month calendar, and appear in Today only when they fall inside the selected Today / Week / Month period, listed soonest first with their day. The Birthdays section in Today only shows when a birthday falls inside the selected period — otherwise it simply isn't there, with no empty-state text. Tap the **Birthdays** tab (next to Cora) to filter the whole page to birthdays. Birthdays were imported from Apple Calendar (28 of them, in `supabase/schema.sql` and the sample data); Mamaie's birthday is deliberately not imported — Mamaie has died.

### Goals

Goals are split into **Long-term** and **Short-term**, each with a progress bar, a slider to update progress, and a next step. Add a goal in Add, with its area and term — the area is required and defaults to the tile you have open, and every goal shows in its tile's colour. The Goals section filters by the selected tile, like Tasks. Each goal has an area dropdown to change its tile, and can be reordered by drag and drop (or ↑ / ↓) — the order is saved. The next step is a dropdown over the tasks linked to the goal, grouped into Past (done), Current and Future (to do); picking one makes it the current next step. Link a task to a goal from the goal card or from the task's fuller edit panel. My goals include the creative atelier, a psychology degree, Apartment (next step: turn the balcony into a creative space), and Product Owner / Project Manager.

## Principles I built this by

- **Plan first, analyse, conclude, then act.** I don't jump straight into building — I plan, look at the plan, reach a conclusion, and only then take action.
- **Test ideas before big changes.** Ease started very basic on purpose, and I stayed at Oracle while testing the creative atelier idea — same approach here: small steps, see how they feel, then grow.
- **Mobile-first and responsive.** I mainly use my phone and my work laptop, so the app has to be nice on a phone as well as on desktop — big tap targets, cards that stack, nothing that needs pinching to read.
- **Calm and soft.** The Warm Minimal look — warm cream with sage, soft pastel accents — and a handwritten "ease" logo (lowercase) in Sacramento that draws itself once on first load, then stays static. The app should ease mental load, not add to it.
- **Modular, customisable later.** The calendar (with the tiles beside it), Today, Tasks, Goals and Add are separate sections, built so they can be reordered, hidden and customised later — with the calendar always first, as the focal point.
- **Timed things at their time, untimed things untimed.** Most events have a time and belong on the timeline; a to-do with no set time should never be forced into a time slot — it lives under "No set time".
- **Work is a line, not a block.** Work fills 9:00–18:00 almost every weekday, so a big Work block would hide everything else that happens during the day. A thin line on the right edge says "work is happening" without taking the space — and it disappears on public holidays and my own holidays.
- **Everything user-inputted.** My long-term goals, my short-term goals, my tasks — all entered by me. No preset data, except clearly-labelled sample goals to start from.
- **Every task belongs to one life area — and so does every goal.** Work, Sport, Health, Creative, Holiday, Personal events, Cora, Birthdays, Chores or Other — and Other is a real area, for tasks that fit nowhere else. Other always goes last in the tabs, as the catch-all. No stray, uncategorised tasks. Goals show in their tile's colour and filter by the selected tile, just like tasks.
- **Bite-sized tasks, rewarded.** From *Atomic Habits*: reward yourself after every bite-sized task, so your brain learns to do more. A progress ring, a streak, and a small reward prompt after each completed task — sometimes a pleasant task, like walking Cora, after a disliked one.
- **UX and accessibility, always.** Semantic landmarks, real buttons, visible focus rings, 44px+ tap targets, labelled inputs, keyboard-navigable week strip and tabs, at least 4.5:1 contrast, and reduced-motion respected (the logo animation and star burst stay still if you prefer reduced motion).
- **Privacy.** The code is public so I can show it in interviews — my personal tasks and goals stay private in Supabase, never in the repo.

## Use it on iPhone

Open the live app in Safari — https://ease2026.vercel.app — then Share → Add to Home Screen, to use it like an app.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and anon key
npm run dev
```

Open http://localhost:3000.

## Supabase setup

1. In Supabase, open the SQL Editor and run `supabase/schema.sql`. It creates the `tasks`, `events`, `goals` and `notes` tables (with `area` on tasks/events/goals and `term` on goals in v2), turns on Row Level Security, and adds starter goals.
2. Set these environment variables in Vercel (Project → Settings → Environment Variables) — never in the code:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   Find them in Supabase: Project Settings → API. The `service_role` key is never shared or committed.

### Renaming the live "Grandparents' apartment" goal (v2)

Re-running `schema.sql` does **not** overwrite goals already in the table, so run this once in the SQL Editor to rename the existing live goal:

```sql
update public.goals
set title = 'Apartment',
    description = 'My own apartment in Bucharest: reorganising, redecorating, keeping it tidy, and general household chores.',
    next_step = 'Turn the balcony into a creative space',
    area = 'Chores',
    term = 'long-term'
where title = 'Grandparents'' apartment';
```

The IKEA PAX wardrobe is done, so the Apartment goal's next step is now turning the balcony into a creative space.

## Deploy

The code lives in GitHub at https://github.com/nicoleanca/ease and deploys automatically on Vercel as project `ease2026`, at https://ease2026.vercel.app. Push to `main` and Vercel deploys.

## Tech stack

- **Frontend:** Next.js 14 (App Router, JavaScript), React 18
- **Styling / UI:** Tailwind CSS 3.4 + shadcn/ui — `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` for icons. Warm Minimal theme: warm cream background, sage green actions, soft pastel accents per life area.
- **Hosting:** Vercel, auto-deploying from GitHub (`ease2026` → https://ease2026.vercel.app), framework set to Next.js via `vercel.json`
- **Database:** Supabase (hosted Postgres, Central EU / Frankfurt). The app uses only the public anon key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) with Row Level Security; the `service_role` key is never used in the app, shared, or committed.
- **Auth:** planned — Google sign-in, so only the owner can see tasks and goals. Until then, v2 uses permissive anon RLS policies (see the note in `supabase/schema.sql`).
- **Accessibility:** semantic landmarks, visible focus rings, 44px+ tap targets, labelled inputs, keyboard-navigable week strip and tabs, reduced-motion respected.
- **Version control:** GitHub (`nicoleanca/ease`, public, MIT, default branch `main`). `node_modules/` and `.env` are never tracked.

### Data model

`supabase/schema.sql` creates four tables:

- `tasks` — to-dos, with `area` (Work, Sport, Health, Creative, Holiday, Personal events, Cora, Birthdays, Chores, Other), an optional `start_time` (a task with a time shows on the day timeline; without one it is untimed), `duration_minutes` (how long it takes — e.g. 15 min for Cora's morning walk, 30 min for the evening one), `follow_up` (the "Then …" step right after, e.g. "Feed Cora"), `recurrence` / `frequency` — one field, `one-off` / `daily` / `weekly` — and `done_dates`, the per-day completion dates for recurring tasks, plus `sort_order`, the manual order on the Tasks list. A chore is a task with area "Chores" (marked `is_chore`).
- `events` — calendar events, with `area`. Birthdays are events with area "Birthdays" and `is_birthday` set — only their day and month recur, every year. A multi-day event has an `end_day` (e.g. the "London" holiday, 27 Nov – 6 Dec); an event with no `start_time` is all-day and shows as a bar across the top of the day.
- `goals` — long-term and short-term goals, with `area` and `term` (`long-term` / `short-term`), a progress value, a `next_step`, and a `sort_order` for the manual order. Tasks link to a goal with `goal_id` on `tasks`.
- `notes` — free notes.

All four tables have Row Level Security enabled. Re-running `schema.sql` is safe: it uses `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` and `ON CONFLICT DO NOTHING` for the starter goals, so it adds missing columns without overwriting existing data.

## Commit messages

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): description` — imperative, lowercase, no trailing period, subject around 50 characters, with a body after a blank line (wrapped at ~72 characters) explaining what changed and why, when it needs one. One logical change per commit, no vague messages like "fix stuff".

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `chore`.

Examples:

```
feat(tabs): add Other life tab
fix(week): hide empty-state text under the Work block
docs(readme): expand the build journal and principles
```

Good commit messages matter here because this repo is also my interview portfolio: the history should show, at a glance, what I built, in what order, and why.

## Build journal

### The idea

I wanted a planner that was actually mine — not another generic to-do app. Something to keep track of what I do, what I need to do, and my goals, with room to grow later with agents.

My approach from the start: plan first, analyse the plan, reach a conclusion, then take action.

### Planning

1. **Decided the shape of the first version** — very basic on purpose. Today, tasks, and goals. No clutter.
2. **Designed the home page** — a week across the top like a calendar, with that day's events, then a deeper dive into today below it.
3. **Chose the hosting** — GitHub for the code, Vercel to put it live, so I can open it on my phone and add it to my home screen like an app. I mostly use my work laptop and my phone, not my personal laptop.
4. **Chose the database** — a small hosted database, so it remembers everything and stays in sync across phone and laptop. I decided against hosting it on my laptop: it would only work when that laptop was on, and I did not want a personal app on a work device.
5. **Picked Supabase** (hosted Postgres, free tier) over Vercel's own Postgres, because it is easier for login and for growing later with agents.

### Naming and branding

- Brainstormed short, one-word names around planning, keeping on track, and a personal assistant.
- Explored Romanian words — I liked **Pas** ("step") and **Azi** ("today"), and did not like **Orar**.
- Played with my nickname Nicu, then decided against using it in the name.
- Landed on the feeling I wanted: making big, daunting tasks easier to digest by splitting them up and organising them — inspirational, feel-good.
- **Chose the name: Ease.**
- **Chose the tagline: Ease — big days, bite-sized**
- Refined the description: it is not about "tasks you can actually do" — I can do anything. The purpose is to ease mental load, stay organised, be efficient and inspired, get time back, and feel empowered.
- Other tagline ideas kept: "Untangle your day, one small step at a time" and "Calm the chaos, bloom at your own pace."

### Setup — the steps I took

#### GitHub

- Created a public repo so I can show it in upcoming interviews: https://github.com/nicoleanca/ease
- Name: `ease`
- Visibility: Public
- Added a README, a Node `.gitignore` (so `node_modules` and `.env` are never tracked), and an MIT license
- Chose SHA-1 as the hash algorithm — Git's normal default
- Default branch: `main`

#### Vercel

- Created a Vercel project from the repo: `ease2026`
- Link: https://vercel.com/nicoles-projects-9ab3c94b/ease2026
- No production deployment yet at setup time — expected, because there was no code in the repo yet. Vercel deploys automatically once code is pushed to GitHub.

#### Supabase

- Project named `ease`, region Central EU (Frankfurt), closest to Romania.
- Project ref: `vupxmqlqnfplcjwvpygf` — project URL `https://vupxmqlqnfplcjwvpygf.supabase.co`.
- Project URL and anon key go into Vercel as environment variables (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`), never into the code.
- The `service_role` key is never shared or committed.
- Data access: Enable Data API, grant API access to new tables automatically, and enable RLS on new tables automatically.

### How I worked with Muse

- Used Muse as a planning partner first: ideas, layout, hosting and database decisions, naming, taglines and descriptions.
- Muse built a first working preview of Ease so I could try the layout on my phone before setting up GitHub, Vercel and Supabase.
- Muse checked each step as it happened — for example, confirming the GitHub repo was public with MIT on `main`, and the Vercel project existed with no deployment yet.
- Muse wrote this build journal, so the decisions and steps are recorded for future interviews.

### What is next

1. Finish the Supabase project and connect it to Vercel.
2. Build the first real version of Ease into the repo — week view on top, Today in depth below, tasks and goals.
3. Update the README description to the revised wording.
4. Open it on my phone, add it to my home screen, and start using it daily.
5. Later: habits, Apple Calendar, reminders, and agents.

### v2 — the redesign (1 December 2026)

- v1 went live at https://ease2026.vercel.app, but it was very plain — so v2 is a proper redesign, not just a new colour.
- Chose **Tailwind CSS + shadcn/ui** as the design system, and the look **Warm Minimal** — warm cream with sage. I picked it from a preview with three moods to choose from (Pastel Bloom and Soft Dusk were the others); the preview is kept in my Library for inspiration.
- The handwritten "ease" logo (lowercase) writes itself once when the page first loads, then stays still.
- The home page is modular — Week, Today, Tasks, Goals as separate sections — so I can reorder, hide and customise them later.
- Everything is user-inputted, with long-term and short-term goals, and tabs for each part of my life: Work, Sport, Creative, Holiday, Personal events, Cora, Birthdays, Chores, and Other (Other last, as the catch-all).
- The week strip is a colour-coded summary of everything, with arrows to move between weeks, and a Week / Month toggle next to the heading to switch to the whole-month view.
- Today is one tile: a to-do list to cross off, gamified with a progress ring, a streak, and a small reward after each bite-sized task — Atomic Habits style, e.g. walk Cora after a task I didn't enjoy.
- The "Grandparents' apartment" goal is now my own apartment, called **Apartment** — reorganising, redecorating, keeping it tidy, household chores. The IKEA PAX wardrobe is done, so its next step is turning the balcony into a creative space.
- Fixed a v1 bug: the Work 9:00–18:00 block no longer shows "No events yet for this day" underneath it.
- Added **Chores as a life-area tab** (with its own terracotta colour in the legend and week dots): household chores for the Apartment goal, with daily / weekly / one-off frequency, ticked off with the same small reward as a task. A chore is a task with area "Chores", stored in the `tasks` table (marked `is_chore`), so running `supabase/schema.sql` again adds the two new columns. Every task now needs an area — the add-task form asks for one (defaulting to the open tab), and old tasks without an area are flagged "Needs an area".

### v2.1 — Chores, every task has an area, Week / Month toggle, Other (1 December 2026)

- **Week / Month toggle:** "This week" became **Week** and "See the whole month" became **Month**, side by side at the top as a toggle — tap to switch between the week strip and the whole-month calendar, instead of the month view being a collapsible section underneath.
- **Chores is a tab, not a tile:** my first instinct was a Chores tile next to Today, but I corrected it — Chores belongs in line with Work, Sport, Creative and the rest, as a life-area tab.
- **Apartment moved under Chores:** the Apartment goal's area changed from "Personal events" to "Chores" (in the code and in the live Supabase row), so it shows up under the Chores tab with the balcony as its next step.
- **Other tab:** a new tab next to Work and Sport, in warm taupe, for tasks that don't fit in any of the categories. Other is a real area — every task still has to have one.
- **Pushes on hold:** from here on, I tell Muse when to push a change to GitHub, because I have a lot of changes coming. Changes are built locally and held until I say push.
- **Commit messages:** from here on, every push gets a proper Conventional Commits message — `type(scope): description`, e.g. `feat(tabs): add Other life tab` — so the history reads well for interviews.

### v2.2 — Birthdays tab (1 December 2026)

- **Birthdays tab:** a new tab next to Cora, in calm blue, for loved ones' birthdays. Add a name and a date in Today, under Birthdays 🎂, and it recurs every year — a 🎂 marker on the week strip and month calendar, listed in Today when it falls today, and the next birthdays listed soonest first. Birthdays are events with area "Birthdays" (marked `is_birthday` in the `events` table), so re-running `supabase/schema.sql` adds the new column. This change is held locally — not pushed — until I say push.

### v2.3 — Calendar as the focal point, day timeline, recurring tasks (1 December 2026)

- **Calendar first:** the calendar moved above the life-area tabs and above Today / Tasks / Goals — it is the focal point of the home page, not a section buried under the tabs.
- **Coloured tabs, no legend:** each life-area tab is now in its own area colour (soft background, coloured border and dot, dark text so contrast stays ≥ 4.5:1), and the colour legend under the week/month calendar was deleted — the tabs carry the colour now. The colour-coded dots on the calendar days themselves stay.
- **Day timeline:** **Today** is the day-timeline view (the default) — the selected day is a tall timeline, 06:00–23:00, one row per hour, never scrolling, with a "now" line on today. The toggle is now Today / Week / Month, in that order, and the old standalone "Today" button under the calendar was removed, so Today lives only in the toggle. Timed events and tasks show at their time, with title, area colour and time; overlapping ones sit side by side. Birthdays are all-day, with a 🎂 chip above the timeline.
- **Timed vs untimed:** tasks and events with a time live on the timeline; tasks with no set time stay in Today under "No set time" and in Tasks — nothing is forced into a time slot.
- **Recurring tasks:** every task now has a Repeat choice (one-off / daily / weekly) and an optional Time in the add-task form — one field, not two, so chores' `frequency` and the new `recurrence` are the same value. A daily task like walking Cora shows every day (morning and evening walks are two daily tasks with different times), with a ↻ marker, and is ticked off per day (`done_dates` in the `tasks` table), so re-running `supabase/schema.sql` adds the `recurrence`, `start_time` and `done_dates` columns.
- **Durations and follow-ons:** tasks (and events, via an end time) now have a duration, shown on the timeline — Cora's walks are the example, 15 min in the morning and 30 min in the evening. Each task can also have a "Then …" follow-on, e.g. "Feed Cora" right after a walk, shown under the task on the timeline and in Today. That adds `duration_minutes` and `follow_up` to the `tasks` table (re-run `supabase/schema.sql` to add them). When Supabase is not configured, the app starts with those two Cora walks as sample tasks from 7 Dec — when I'm back in Romania, none while I'm in London — so the timeline shows how it works; they can be deleted like any task.
- **Work is a line:** Work 9:00–18:00 is no longer a block in Today — it is a thin sage line on the right edge of the timeline, with no text. It shows on weekdays except on Romanian public holidays (1–2 Jan, 6–7 Jan, Easter Monday, 1 May, 1 Jun, Whit Monday, 15 Aug, 30 Nov, 1 Dec, 25–26 Dec) and on days with a Holiday-area event. Events during 9:00–18:00 still show on the timeline, in front of the line.
- Held locally — not pushed — until I say push.

### v2.4 — Other last, Today timeline arrows, now at one third (1 December 2026)

- **Other goes last:** the Other tab moved from next to Work/Sport to the end of the tabs — All, Work, Sport, Creative, Holiday, Personal events, Cora, Birthdays, Chores, Other. It is the catch-all for tasks that fit nowhere else, so it sits at the end, not in the middle. Everything else about it is unchanged (warm taupe, a real area in the add-task picker).
- **Today timeline, no scroll:** the day timeline no longer scrolls. It shows only the hours that fit in the box (measured from the box itself, so a phone and a laptop show different windows), and up/down arrows move the visible window one hour earlier or later. By default the window starts at 08:00, but on today it loads with the current time about one third down the box — a bit of the morning above, the rest of the day below — clamped to 06:00–23:00, with the "now" line still visible. Timed events and tasks are clipped to the visible window, and the Work line is clipped the same way.
- Held locally — not pushed — until I say push.

### v2.5 — Tall week view with hours, tiles on the right (1 December 2026)

- **Week view, much taller, with hours:** Week is no longer a small strip of day buttons — it is a tall grid, the hours of the day (06:00–23:00) listed down the left, one column per day, with timed events placed at their time in their day's column, so the week view dominates the page as the main focus. On a phone the grid scrolls sideways, keeping the hours visible. Week arrows stay, tapping a day jumps to its Today timeline, and the thin sage Work line (9:00–18:00, no text, skipped on public holidays and personal holidays) shows in each weekday column.
- **Coloured tiles on the right:** the life-area tiles moved from above/below the calendar to a vertical column on the right-hand side of the calendar on desktop (calendar wide on the left, tiles on the right). On a phone they sit below the calendar as a horizontal scroll row, since a side column won't fit. Each tile keeps its own area colour.
- Held locally — not pushed — until I say push.

### v2.6 — Tasks for the selected period, under the calendar (1 December 2026)

- **Period task list:** directly under the calendar views, a task list follows what is selected — Today lists the selected day's tasks, Week lists the whole week grouped by day, Month lists the whole month grouped by day. It respects the coloured tile selected, and each row shows the title, area chip, day, time and duration if it has one, a ↻ marker if it repeats, and a checkbox to tick it off per day; untimed tasks are marked "No set time".
- **No duplicate list:** this is now the tasks list, so the standalone Tasks section below was removed rather than showing the same list twice. The Today tile still keeps its own to-do list (timed / "No set time") with the progress ring, streak and reward.
- Held locally — not pushed — until I say push.

### v2.7 — Tasks list moved under the tile list (1 December 2026)

- **Tasks under the tiles:** the period task list moved from under the calendar to under the coloured life-area tile list — in the right-hand column on desktop (the column was widened from 208px to 320px so task rows stay readable), and directly under the tile row on a phone. The list itself is unchanged: Today lists the selected day's tasks, Week the whole week grouped by day, Month the whole month grouped by day, filtered by the selected tile, with a checkbox per row to tick off (per day, for recurring tasks) and "No set time" on untimed tasks.
- Held locally — not pushed — until I say push.

### v2.9 — Tasks as a post-it note, goals belong to a tile (1 December 2026)

> Later the same day I decided I didn't like the post-it look after all — see v2.11, where Tasks became plain beige with just a line under each row.

- **Tasks is a post-it note:** titled only "Tasks", after the calendar and tiles. Soft yellow, ruled lines, one task per line, a little circle at the start of each line to tick (and cross through). Each row is coloured by its tile. Tap the text to edit it right on the row, tap × to delete it, and the last row is a "+" to add a new task. Drag rows by the handle to reorder them, or use ↑ / ↓ — the order is saved in a new `sort_order` column on `tasks` (re-run `supabase/schema.sql` to add it).
- **Layout order:** calendar and tiles stay together — side by side on desktop, one under the other on a phone — then Tasks, then Today, then Goals.
- **Goals belong to a tile too:** every goal belongs to one life-area tile, shows in its tile's colour, filters by the selected tile like Tasks, and the add-goal form requires an area, defaulting to the open tile. Long-term / Short-term split stays.
- Held locally — not pushed — until I say push.

### v2.8 — Logo in Sacramento, lowercase (1 December 2026)

- **Logo font: Sacramento.** I tried Caveat, then Oooh Baby, and disliked both — so I picked Sacramento from a preview of eight handwriting fonts, all showing "ease" in lowercase.
- **Lowercase "ease":** the logo is always lowercase, never a capital E.
- Held locally — not pushed — until I say push.

### v2.10 — All-day bars, London trip sample data (1 December 2026)

- **All-day bars at the top of the day:** like Outlook all-day meetings — a solid coloured bar across the top of the day. A Romanian public holiday gets a labelled bar ("Romanian National Day — public holiday", on 1 Dec 2026), and an all-day event gets a bar in its tile's colour. The bars show at the top of the Today timeline, across the top of each day column in the Week grid, and in the Month cells. Multi-day events use a new `end_day` column on the `events` table (re-run `supabase/schema.sql` to add it).
- **London trip sample data:** a multi-day Holiday event "London", 27 Nov – 6 Dec 2026, so I'm off work Wed 2 – Fri 4 Dec too — a bar on every day of the trip, and no Work line on any of those days. The flight home, "BA878 · London Heathrow → Bucharest", Sun 6 Dec at 18:50 (arrives 00:05 Mon 7 Dec), and a "Check in for BA878" reminder, Sat 5 Dec at 18:50. Cora's walks start again when I'm back in Romania on 7 Dec — daily, 15 min in the morning (08:00) and 30 min in the evening (18:30), then Feed Cora — and none while I'm in London. The same story is in the sample data in the app and in the `schema.sql` seed inserts (guarded, so re-running the file never duplicates them or overwrites live rows).
- Held locally — not pushed — until I say push.

### v2.11 — Aligned widths, Tasks 60% / Notes 40%, plain beige Tasks (1 December 2026)

- **One shared page width:** the calendar + tiles block used to be wider (1020px) than the sections below (680px). Now everything uses the same width, so the left and right edges line up all the way down the page.
- **Tasks 60% / Notes 40%:** after the calendar and tiles, Tasks and Notes sit side by side — Tasks takes 60%, Notes 40%. On a phone they stack, Tasks first, then Notes. Today and Goals follow below, full width.
- **Notes section:** titled only "Notes". The `notes` table already existed, but there was no Notes section on the page — now there is one.

> Later the same day I changed my mind about the shape of Notes — see v2.13, where it became one free-writing area instead of titled note cards.
- **Tasks is plain beige now:** I didn't like the post-it yellow and ruled lines, so Tasks is plain beige like the other sections — no background image, no ruled background lines. What I meant by lines is just a little line under each row (a bottom border). Everything else stays: the circle to tick and cross off, colour by tile, inline edit, delete, "+" row, drag and drop. The "+" sits in exactly the same column as the tick circles above it, so the add row lines up with the rest of the list.
- **Cleaner rows, fuller edit:** on Tasks, only the circle and the text show by default — the drag handle, ↑ / ↓, edit and delete only appear on hover or keyboard focus, and are always visible on touch devices. The ✎ edit control at the end of a row opens a fuller edit panel: for a task, due date, time, duration, area and follow-on. The quick inline text edit stays too — tap the text to edit it right there. (Notes no longer has rows — see v2.13.)
- Held locally — not pushed — until I say push.

### v2.12 — Today timeline 08:00–22:00, no arrows (1 December 2026)

- **Whole day in one view:** the Today timeline now shows 08:00–22:00, one row per hour, with no up/down arrows — the old arrow window (06:00–23:00, showing only the hours that fit, "now" about one third down) is gone. On desktop the full 14 hours show with no scroll; on a small phone the timeline card scrolls vertically only if the hours genuinely don't fit.
- **Nothing outside the range is hidden:** timed things before 08:00 show as chips above the timeline ("Before 08:00"), and things at/after 22:00 as chips below it ("After 22:00") — tapping a task chip still ticks it off. An item that starts in range but runs past 22:00 is clipped at the bottom of the timeline. The "now" line still shows when now is inside 08:00–22:00, and the Work line 9:00–18:00 stays. The Week grid keeps its own wider 06:00–23:00 range.
- Held locally — not pushed — until I say push.


### v2.13 — Goals: reorder, area dropdown, next-step dropdown (1 December 2026)

- **Reorder goals:** drag a goal card by its handle to reorder it, or use ↑ / ↓ — the order is saved in a new `sort_order` column on `goals` (re-run `supabase/schema.sql` to add it), within each term (long-term / short-term).
- **Area dropdown on each goal:** change a goal's tile right on its card — its colour and which tile filter it appears under update straight away. The add-goal form still requires an area, defaulting to the open tile.
- **Next-step dropdown:** each goal's next step is now a dropdown over the tasks linked to that goal, grouped into Past (done), Current and Future (to do) — so I can see the whole story of the goal at a glance. Picking a task in the dropdown makes it the current next step. Tasks link to a goal with a new `goal_id` column on `tasks` (re-run `supabase/schema.sql` to add it): link one from the goal card ("Link a task to this goal") or from a task's fuller edit panel (✎ → Goal). Sample data: the Apartment goal has three linked sample tasks — "Clear the old wardrobes" (done, past), "Turn the balcony into a creative space" (current next step) and "Sketch the balcony layout" (future).
- **Tasks rows go back to clean:** hovering a row shows the drag handle, ↑ / ↓, edit and delete — and clicking somewhere else hides them again, so the row returns to just the circle and the task text. (React state, not just hover CSS, so it also resets when focus stays in the row after a click elsewhere.) Same on the fuller edit: saving or deleting a row returns it to clean.
- **"+" is just typing now:** tap + and just type the task, press Enter and it's created — no area/time form up front. The area defaults to the tile you have open, or Other (the catch-all) when All is open, so it can never silently fail for a missing area. Add the time and other details afterwards with the ✎ edit on the row. The + row stays open after Enter so another task can be typed straight away; Escape or × closes it.
- **Notes is one free area now:** not titled note cards with add/edit/delete per note — just one big text area to write random thoughts in, saved as you type (debounced), to Supabase as the notes row titled "Notes", with the on-device fallback like the Today "How the day went" note. Same 40% width and place next to Tasks. Any titled notes from the earlier design are merged into the free area once, on first load, and then removed. Notes have no area — they are not tied to any tile, so there is no area picker, no area stored on the Notes row, and no tile filtering for Notes (re-run `supabase/schema.sql` to drop the `area` column from `notes` if an earlier version added it).
- **Fixed: Add buttons in Tasks didn't work.** With "All" open the area defaults to blank, and the browser's own `required` check on the area dropdown blocked the submit before the app's own "Choose an area." message ever ran — so tapping Add looked dead. The native check is gone now: the app shows its own message instead, an empty task title says "Write the task first.", and if the Supabase save fails the task is kept on the device instead of vanishing. Same fix on the Today add-task form and the add-goal form.
- **Area dropdowns are smaller and show colour:** one shared compact dropdown everywhere an area is picked (Tasks, Goals, events) — it sizes to its content instead of stretching full-width, shows a dot in the selected area's colour beside it, and each option in the list is its area's colour with a ●. Notes have no area at all, so there is no area dropdown on Notes.
- Held locally — not pushed — until I say push.

### v2.14 — One big Add section (1 December 2026)

- **Add — one place to add things, one step at a time:** a big section titled only "Add", at the bottom of the page after Goals — a collapsible dropdown, closed by default. First pick what you're adding — Event, Birthday, Goal or Holiday — then one question per step (with a "Step x of y" and a progress bar), then Save. Back goes a step, or back to the four choices.
- **The scattered add forms are gone:** the add-an-event and add-a-birthday forms that lived in Today, the add-task form that lived in Today, and the add-a-goal card that lived in Goals are all removed — Today keeps its timeline, events list, to-dos and progress, with no add forms in it. Tasks are still added with the "+" row in Tasks, and Notes is still its own free area — neither moved into Add.
- **Holiday is a kind of its own:** it asks where, first day off and last day off, and saves as a multi-day, all-day event (area Holiday, using the existing `end_day` column on `events` — no new Supabase change needed), so it shows as an all-day bar on every day in its span and the Work line is off for the whole trip. An event asks what, which day, what time (optional) and which tile; a birthday asks whose and when; a goal asks what, a first small step (optional), which tile and long-term or short-term.
- Held locally — not pushed — until I say push.

### v2.15 — Tasks persist to Supabase, Notes are per-day, Health tile (1 December 2026)

- **Persistence fixed — tasks now really save.** The old insert helper retried a failed insert after stripping almost every column, including the title, so a failed first insert silently produced a row with no title (or nothing at all): the item showed on this device only and vanished on refresh, and events/goals added in Add disappeared without a word. Now the retry strips only the one column the database names as missing, never the title, and if a save still fails the item stays on this device and a banner at the top of the page says so (instead of failing silently). The same for ticking off, editing, deleting and reordering tasks, and for events, birthdays, goals and holidays — a failed write reverts the change on screen and shows the error. Tasks, events, goals and holidays added in the live app are written to Supabase and are still there after a refresh.
- **Notes are per day now.** The Notes section (40%, next to Tasks) shows the selected day's note — change the day and it shows that day's note; what is written is saved for that day (debounced, and flushed at once when the day changes). It is still one free area, no title, no tile. The Today tile's "How the day went" was the same note twice, so it is gone — there is one per-day notes area, not two. Old free notes and titled note cards are migrated once into today's note, then removed.
- **Two Supabase fixes in `supabase/schema.sql` (re-run it):** the file used to run the `notes` ALTERs before the `notes` table was created, so on a fresh database they errored; the table is created first now. And saving a per-day note uses upsert on `day`, which needs a unique index — databases created with the v1 schema have no unique(day) constraint, so the upsert failed and the note never reached the database; the file now adds `notes_day_unique`, and the app falls back to select-then-update/insert on old databases.
- **Health tile:** a new life-area tile, "Health", after Sport and before Creative (Other still last), calm teal, for doctors appointments and anything medical. It is in the tile filter, the area dropdowns and Add's tile choices. The "Psiho" event (Mon 14 Dec, 13:00–14:00) moved from Personal events to Health.
- **Apple Calendar events added:** from Nicole's Mac calendar, 27 Nov – 14 Dec — "Dinner kent chris" (Sat 28 Nov, 19:00–20:00, Personal events), "Threesix Intermediate (Women's only)" (Mon 30 Nov, 18:30–19:20, Sport, 32 Shipwright Street, London) and "Psiho" (Mon 14 Dec, 13:00–14:00, Health). The London holiday and the BA878 flight were already there; the public holidays (St Andrew 30 Nov, National Day 1 Dec) are not added as events — the public-holiday bar covers them.
- **Add moved to the bottom as a dropdown:** the Add section now sits after Goals, at the bottom of the page, as a collapsible dropdown — closed by default, tap its header to expand it. Page order at the time: calendar + tiles, Tasks 60% / Notes 40%, Today, Goals, then Add. (Later, v2.18 moved Today above Tasks/Notes and made it compact.)
- **Goals are clean until you edit them:** like Tasks rows, a goal now just shows its area in its colour and its next step as plain text. The reorder arrows (↑ / ↓), the ✎ edit button and a × delete button only appear on hover or focus (always visible on touch). Tap ✎ and the area dropdown and the next-step dropdown (past / current / future tasks) appear, along with linking a task to the goal. Goals can be deleted now too — from Supabase as well as the screen.
- **Work line off for the whole London trip:** the Work-line check already uses the multi-day event span, so the 9:00–18:00 line is off every weekday of the London holiday, 27 Nov – 6 Dec — including Wed 2, Thu 3 and Fri 4 Dec — and back on Mon 7 Dec. The Work colour dot in the day headers is fixed the same way: it no longer shows on public holidays or Holiday-area days.
- Held locally — not pushed — until I say push.

### v2.16 — Task edits really save, and the live DB gets every column (1 December 2026)

- **The bug:** saving a task edit showed "Couldn't save to Supabase (Could not find the 'area' column of 'tasks' in the schema cache)". The live database was built from the small SQL blocks, never a full run of `supabase/schema.sql`, so it never got `tasks.area` (or `events.area`). And the edit save sent the whole change in one update — one missing column rejected the entire update, the app reverted it, and the task kept its old colour and its old place on the calendar.
- **The fix in the app:** updates now retry without just the column the database names as missing (one at a time, if several are missing), so the rest of the edit saves — the row's colour, time and day all update at once — and the banner names the missing column instead of the whole edit silently reverting. Only if nothing can be saved does the change revert. Same retry for inserts. `is_chore` now follows the resolved area, so a Chores task stays a chore even if the area field is left blank in edit.
- **The fix in `supabase/schema.sql`:** it now has `ADD COLUMN IF NOT EXISTS` for *every* column the app writes — tasks, events, goals and notes — including the v1 columns themselves, so one full re-run of the file fixes the live database. Re-running it also inserts the "London" holiday (27 Nov – 6 Dec, area Holiday) if it isn't there yet — that is what turns the Work line off Wed–Fri: the live app only hides Work when a Holiday event is actually in the database, and the London event only existed as sample data and in this file, never in the live DB.
- Held locally — not pushed — until I say push.

### v2.17 — Birthdays only show on the day, imported from Apple Calendar (2 December 2026)

- **Birthdays section only shows on an actual birthday day.** The old empty state ("No birthdays saved yet — add a loved one in Add below…") and the "Only the day and month repeat each year" line are gone — the Birthdays 🎂 section in Today simply doesn't appear at all when nobody has a birthday on the selected day. When someone does, it shows 🎂 "Happy birthday, [name]!" plus the next birthdays soonest first. The 🎂 chips on the calendar days and the upcoming-birthdays list are unchanged, and they only render when there is a birthday to show.
- **28 birthdays imported from Apple Calendar**, as birthday events (area "Birthdays", `is_birthday` true, only day/month recur yearly) in both the sample data and the guarded seed inserts in `supabase/schema.sql` (re-running never duplicates them). Gabriela Bff's 29th Birthday was listed twice in Apple Calendar and is seeded once. Mamaie's birthday (4 Dec) is deliberately NOT imported — Mamaie has died, and Nicole asked for her birthday to be removed.
- Held locally — not pushed — until I say push.

### v2.18 — Today moved up and made compact (2 December 2026)

- **Today sits above Tasks and Notes now.** Page order: calendar + tiles, Today, Tasks 60% / Notes 40%, Goals, then Add (collapsible dropdown at the bottom).
- **Today is smaller:** one compact tile instead of the tall in-depth section — the day's timed items as a short list (time, area colour, title, tick a task off right there), untimed items after them, all-day bars on top when there is one, and the next birthday shown only on the day itself. The old separate Events box and the long to-do list with Timed / No set time headings are gone.
- **The gamifying bit stays:** the progress ring (smaller now), the "x of y done" counter, the streak, and the Atomic Habits reward prompt after a completed task.
- **The full timeline is not lost:** it still lives in the calendar's Today view above — "See the full day timeline, 08:00–22:00" in the tile switches the calendar to it.
- Held locally — not pushed — until I say push.

### v2.19 — Move tasks between days in the Week view (2 December 2026)

- **"Move to…" on each task row, Week view only.** Hover (or focus) a task row and a small dropdown appears in with the other hover controls — pick any day of the week shown (Mon–Sun) and the task moves there at once, under that day's group. Dragging a row onto a row under another day does the same thing. The move changes the task's due date and is saved to Supabase with the same update-and-revert pattern as other edits, so a move that can't save goes back to its old day on screen with a banner at the top, instead of silently vanishing on refresh. No Supabase change needed — `tasks.due_date` already exists.
- **Recurring tasks can't be moved one day at a time** — a daily or weekly task falls on every day it repeats on, so there is no single day to move it from. The picker is disabled for them, and changing the date in the row's Edit panel moves the whole series.
- Held locally — not pushed — until I say push.

### v2.20 — Today follows the selected period (2 December 2026)

- **Today only shows the selected period.** The compact Today tile above Tasks/Notes used to always show the single selected day, even when Week or Month was chosen above it. Now it follows the calendar toggle: Today shows only today's events, birthdays and todos; Week shows only that week's, grouped by day; Month shows only that month's, grouped by day. Nothing from outside the period appears, and days with nothing on them are left out so the tile stays small. A task with no due date belongs to the selected day only.
- **The gamifying bit follows the period too:** the progress ring, "x of y done" counter and streak count the selected period, not just one day. The reward prompt after a completed task is unchanged.
- **Birthdays follow the period too:** the Birthdays section in Today only appears when a birthday falls inside the selected period (the old "next birthdays soonest first, no matter the period" list is gone). The heading also names the period — "Week 30 Nov – 6 Dec" or "December 2026" — and "See the full day timeline" only shows in the Today view.
- No Supabase change needed.
- Held locally — not pushed — until I say push.

<!-- deploy trigger: Vercel reconnected to nicoleanca/ease on 2026-12-01 -->
