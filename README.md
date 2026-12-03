# Ease

**Ease — big days, bite-sized**

**Live app: https://ease2026.vercel.app**

- GitHub repo: https://github.com/nicoleanca/ease
- Vercel project: https://vercel.com/nicoles-projects-9ab3c94b/ease2026

Ease is a calm personal planner that eases mental load and keeps you organised, turning big daunting days and goals into bite-sized steps, so you get time back, feel inspired, and empowered.

## Why I built this

I'm a visual person. I need to see my day laid out in front of me, the calendar, the tasks, all of it, and cross things off as I go. There's something about that little line through a task that tells your brain: look, you did that.

Without it, everything just piles up in my head. The multitasking, the speed of it all, a hundred little things fighting for attention every day. It's easy to lose track and feel like you're drowning in it.

So I built Ease to get it out of my head and onto one calm page. See it, do one small thing, cross it off, breathe. That's the whole idea.

> Built with Muse, Meta's personal AI agent, as a planning and building partner — from the first idea, through naming and branding, to the live app.

## What it does

- **Sign in with Google** — your planner is private: anyone who isn't signed in sees only a calm sign-in screen, never your data. Sign in with your Gmail, no new password, and the header shows "Signed in as …" with a Sign out button. Row Level Security is owner-only — every row has a `user_id`, and only you can read or write your own rows. Existing rows are claimed for you on first sign-in.
- **Warm Minimal design** — warm cream background, sage green actions, soft pastel accents, built with Tailwind CSS + shadcn/ui. A handwritten "ease" logo (lowercase) in the Sacramento font writes itself once when the page first loads, then stays still.
- **Life areas, each in its own colour** — All, Work, Sport, Health, Creative, Holiday, Personal events, Dog, Birthdays, Chores, and Other. Each area is coloured (soft background, coloured border and dot, dark text so it stays readable), so there is no separate colour legend — the areas carry the colour. On desktop they sit in a vertical column on the right of the calendar; on a phone they sit below it as a horizontal scroll row. Tap one and the calendar, Today, tasks and goals filter to just that part of life. Everything is user-inputted — no preset tasks or goals. Areas are meant to be customisable: not every user has a dog, so areas should be renameable, addable and removable (on the todo list).
- **Every task and goal has an area** — pick one when you add it (it defaults to the area you have open). An old item with no area is flagged "Needs an area". Tasks that fit nowhere go under Other, always last.
- **Calendar first** — the calendar is the focal point, at the top of the page, with a **Today / Week / Month** toggle next to its heading (Today first, and default). Today is a day timeline, 08:00–22:00 in one view, with a "now" line; items before 08:00 or after 22:00 show as chips above or below it, never hidden. Week is a tall grid with the hours down the left (06:00–23:00), one column per day. Month is the whole-month calendar. Only one view shows at a time; picking a day in Week or Month jumps to its Today timeline. Most events have a time and show at that time; overlapping ones sit side by side. Birthdays are all-day, with a 🎂 chip above the timeline.
- **Work is a line, not a block** — work, 9:00–18:00 on weekdays, is a thin sage line on the right edge of the timeline, with no writing on it. It is off on public holidays and on days with a Holiday-area event. Other events during work hours still show, in front of the line. All-day events and public holidays get a labelled bar across the top of the day.
- **Today, in one small tile** — compact, right under the calendar and above Tasks and Notes, and it follows the period selected above: Today shows only today's events, birthdays and todos; Week shows only that week's, grouped by day; Month shows only that month's, grouped by day. Timed items first, untimed after them, all-day bars on top when there is one. The progress ring, "x of y done" counter and streak are kept small and count the selected period. Gamified the Atomic Habits way: after every bite-sized task you get a small reward prompt — for example, a pleasant task after one you didn't enjoy — so finishing a step trains your brain to do more. "See the full day timeline, 08:00–22:00" (Today view only) switches the calendar to its Today view.
- **Tasks** — titled only "Tasks", plain beige like the other sections, one task per row with a line under each row. Only the circle and the text show by default — drag handle, ↑ / ↓, edit and delete appear on hover or focus, and are always visible on touch. Tap the circle to tick a task off, tap the text to edit it, tap ✎ for a fuller edit (due date, time, duration, area, follow-on, goal link), and use the "+" row to add one — just type, press Enter, add details later. Drag rows (or use ↑ / ↓) to reorder; the order is saved. The list follows the selected period, grouped by day in Week and Month. In the Week view, move a task to another day with the "Move to…" dropdown on the row, or drag it onto a row under another day — the move is saved, so it stays there after a refresh. Recurring tasks (one-off / daily / weekly, with an optional time, duration and a "Then …" follow-on) are ticked off per day, with a ↻ marker; change the date in Edit to move a whole series.
- **Notes** — titled only "Notes", beside Tasks: Tasks takes 60% of the width, Notes 40%, stacking on a phone. One big free area for random thoughts, saved as you type — **per day**: it shows the selected day's note. No titled cards, no area, no tile filtering.
- **Goals** — split Long-term / Short-term, each with a progress bar, a slider, and a next step. The next step is a dropdown over the tasks linked to the goal, grouped Past (done), Current and Future (to do). Goals belong to an area too, show in its colour, filter by the selected area, and can be reordered by drag and drop. Long-term goals are meant to be reviewed after a couple of months.
- **Birthdays** — add a name and a date in Add and it comes back every year: a 🎂 marker on the calendar, listed in Today when it falls inside the selected period. The Birthdays section only appears on a day that actually is someone's birthday — no empty state. Birthdays are events with area "Birthdays" (`is_birthday` in the `events` table); only the day and month repeat.
- **Feeling extra productive?** — an optional section after Goals, for a good day when you feel like putting your life together. Closed by default, so it never nags. It shows only the suggestions that apply, computed from your data: areas with no long-term goal yet (one tap opens Add with that area and long-term already set), long-term goals to review (lowest progress first, with a "Review by" hint two months after the goal was created), and areas with nothing in them in the last month (gently flagged, one tap to add something small). If nothing applies, it just says "Everything's covered — enjoy the good day."
- **Journal — an open book at the bottom** — the last section, after Add. Two warm paper pages side by side on desktop (left — what you did that day, pulled from your data: tasks ticked off and events that happened; right — your thoughts, free-writing, saved per day), stacked on a phone, with a spine down the middle and ruled lines. ‹ › beside the date turn the page to another day. For a productive day there are stickers to add — a small, calm set (⭐ 🌸 ☀️ 💛 🍃 🏅), saved with the entry, removable by tapping again. If most of the day's tasks are done, the book suggests a sticker — it never sticks one on by itself. Journal is separate from the per-day Notes next to Tasks.
- **Add — one big section for adding things** — titled only "Add", after Goals, a collapsible dropdown, closed by default. Pick Event, Birthday, Goal or Holiday, then one question per step, then Save. A holiday is a multi-day, all-day event, so it shows as an all-day bar on every day in its span and the Work line is off for the whole time. Tasks and Notes are not in Add: Tasks has its own "+" row and Notes is its own free area.
- **Modular home page** — Calendar (with the areas beside it), Today, Tasks and Notes side by side, Goals, "Feeling extra productive?", Add and Journal are separate sections, built so they can be reordered, hidden and customised later.

Data is saved in Supabase (hosted Postgres) so it stays in sync across phone and laptop. If Supabase isn't configured yet, the app falls back to saving on the device only, and says so on screen.

## How to use it

Open the live app in Safari — https://ease2026.vercel.app — then Share → Add to Home Screen, to use it like an app. Ease is mobile-first and responsive: it is designed to be nice on a phone as well as on desktop.

Tap an area to filter the whole page to that part of life. Add tasks with the "+" row in Tasks, add events, birthdays, goals and holidays in Add, write the day's note in Notes, and write the longer record in the Journal at the bottom.

## Principles I built this by

- **Plan first, analyse, conclude, then act.** No jumping straight into building.
- **Test ideas before big changes.** Ease started very basic on purpose; small steps, see how they feel, then grow.
- **Mobile-first and responsive.** Big tap targets, cards that stack, nothing that needs pinching to read.
- **Calm and soft.** Warm Minimal — warm cream with sage, soft pastel accents — and a handwritten "ease" logo that draws itself once, then stays static. The app should ease mental load, not add to it.
- **Modular, customisable later.** Separate sections, built to be reordered, hidden and customised later — with the calendar always first, as the focal point.
- **Timed things at their time, untimed things untimed.** A to-do with no set time is never forced into a time slot.
- **Everything user-inputted.** Long-term goals, short-term goals, tasks — all entered by the user. No preset data, except clearly-labelled sample goals to start from.
- **Every task and goal belongs to one life area.** No stray, uncategorised items; Other is the catch-all, always last.
- **Bite-sized tasks, rewarded.** From *Atomic Habits*: reward yourself after every bite-sized task, so your brain learns to do more. A progress ring, a streak, and a small reward prompt after each completed task.
- **UX and accessibility, always.** Semantic landmarks, real buttons, visible focus rings, 44px+ tap targets, labelled inputs, keyboard-navigable views, at least 4.5:1 contrast, reduced-motion respected.
- **Privacy.** The code is public so it can be shown in interviews — personal tasks and goals stay private in Supabase, never in the repo.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and anon key
npm run dev
```

Open http://localhost:3000.

## Supabase setup

1. In Supabase, open the SQL Editor and run `supabase/schema.sql`. It creates the tables, turns on Row Level Security, and adds starter goals.
2. Set these environment variables in Vercel (Project → Settings → Environment Variables) — never in the code:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   Find them in Supabase: Project Settings → API. The `service_role` key is never shared or committed.
3. Enable Google sign-in in Supabase (Dashboard → Authentication → Providers → Google — not the OAuth Server page, that's for letting other apps sign in with your project): turn the Google provider on. Supabase needs a Google Client ID and Client Secret, and those come from Google, not Supabase — a Google Cloud free trial account was needed to get them (console.cloud.google.com, signed in with Gmail). Steps: create a project called Ease in Google Cloud Console → APIs & Services → OAuth consent screen (External, app name Ease, your email) → APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application → under Authorised redirect URIs add `https://vupxmqlqnfplcjwvpygf.supabase.co/auth/v1/callback` → Create, then copy the Client ID and Client Secret into Supabase's Google provider settings. Never share the secret or commit it anywhere — it lives only in Supabase.
4. Add the redirect URLs in Supabase (Dashboard → Authentication → URL Configuration → Redirect URLs): `https://ease2026.vercel.app` and, for local dev, `http://localhost:3000`. The app redirects back to the site itself after Google sign-in, so the live URL must be listed or sign-in fails.
5. Run `supabase/schema.sql` in the SQL Editor (step 1) — it adds a `user_id` column to every table and replaces the old permissive anon policies with owner-only ones, so only the signed-in user can read or write their own rows. Or run just the auth block below.

### Sign in with Google

Tap "Sign in with Google" on the sign-in screen (Gmail, `nicoleanca06@gmail.com`, no new password); the header shows "Signed in as …" with a Sign out button. Anyone who isn't signed in sees only the sign-in screen.

Every table has a `user_id` column (the Supabase Auth user id). New rows are stamped with it, and reads only ask for your rows. Existing rows have no `user_id` yet — on first sign-in the app claims them for you and says so on screen, so nothing is lost. If the app says the `user_id` column is missing, run the SQL below (or the whole `supabase/schema.sql`) and refresh.

```sql
alter table public.tasks add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.events add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.goals add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.notes add column if not exists user_id uuid references auth.users (id) on delete cascade;

drop policy if exists "anon all tasks" on public.tasks;
drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all to authenticated
  using (user_id = auth.uid() or user_id is null)
  with check (user_id = auth.uid());

drop policy if exists "anon all events" on public.events;
drop policy if exists "own events" on public.events;
create policy "own events" on public.events
  for all to authenticated
  using (user_id = auth.uid() or user_id is null)
  with check (user_id = auth.uid());

drop policy if exists "anon all goals" on public.goals;
drop policy if exists "own goals" on public.goals;
create policy "own goals" on public.goals
  for all to authenticated
  using (user_id = auth.uid() or user_id is null)
  with check (user_id = auth.uid());

drop policy if exists "anon all notes" on public.notes;
drop policy if exists "own notes" on public.notes;
create policy "own notes" on public.notes
  for all to authenticated
  using (user_id = auth.uid() or user_id is null)
  with check (user_id = auth.uid());
```

If you haven't run the SQL yet, the app still works — it falls back to the old policies and shows a banner saying to run `supabase/schema.sql`. The localStorage fallback is only used when Supabase isn't configured at all (local preview), never as a way to share data between users.

The Journal needs its own table — run `supabase/schema.sql`, or this block:

```sql
create table if not exists public.journal_entries (id uuid primary key default gen_random_uuid(), day date not null, content text not null default '', stickers text[] not null default '{}', user_id uuid references auth.users (id) on delete cascade, created_at timestamptz not null default now());
create unique index if not exists journal_entries_day_unique on public.journal_entries (day);
alter table public.journal_entries enable row level security;
create policy "own journal_entries" on public.journal_entries for all to authenticated using (user_id = auth.uid() or user_id is null) with check (user_id = auth.uid());
```

Note: re-running `supabase/schema.sql` does **not** overwrite rows already in the tables — to rename an existing live goal, use a SQL `UPDATE` on that row instead.

## Deploy

The code lives in GitHub at https://github.com/nicoleanca/ease and deploys automatically on Vercel as project `ease2026`, at https://ease2026.vercel.app. Push to `main` and Vercel deploys.

## Analytics and SEO

Vercel Analytics is in the app (`@vercel/analytics`, `<Analytics />` in the layout) — enable it in the Vercel dashboard under project Settings, Analytics. Google Analytics (GA4) is not set up yet: it still needs a Measurement ID, created by making a GA4 property at analytics.google.com. SEO basics are in place for the public sign-in page only (openGraph and Twitter card metadata, plus a sitemap and robots file listing just the homepage), since the planner itself is private behind sign-in.

## Tech stack

- **Frontend:** Next.js 14 (App Router, TypeScript), React 18. The app started in JavaScript to get v1 live fast, then moved to TypeScript on 2 December 2026. Same files, same behaviour, just typed now, so mistakes like a wrong field name get caught before the page ever loads.
- **Styling / UI:** Tailwind CSS 3.4 + shadcn/ui — `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` for icons. Warm Minimal theme: warm cream background, sage green actions, soft pastel accents per life area.
- **Hosting:** Vercel, auto-deploying from GitHub (`ease2026` → https://ease2026.vercel.app), framework set to Next.js via `vercel.json`
- **Database:** Supabase (hosted Postgres, Central EU / Frankfurt). The app uses only the public anon key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) with Row Level Security; the `service_role` key is never used in the app, shared, or committed.
- **Auth:** Supabase Auth, Google sign-in — sign in with Gmail, no new password. Row Level Security is owner-only: every row has a `user_id`, and only the signed-in owner can read or write their own rows.
- **Accessibility:** semantic landmarks, visible focus rings, 44px+ tap targets, labelled inputs, keyboard-navigable views, reduced-motion respected.
- **Version control:** GitHub (`nicoleanca/ease`, public, MIT, default branch `main`). `node_modules/` and `.env` are never tracked.

### Data model

`supabase/schema.sql` creates five tables:

- `tasks` — to-dos, with `area`, an optional `start_time` (a task with a time shows on the day timeline; without one it is untimed), `duration_minutes`, `follow_up` (the "Then …" step right after), `recurrence` / `frequency` — one field, `one-off` / `daily` / `weekly` — and `done_dates`, the per-day completion dates for recurring tasks, plus `sort_order` for the manual order. A chore is a task with area "Chores" (marked `is_chore`).
- `events` — calendar events, with `area`. Birthdays are events with area "Birthdays" and `is_birthday` set — only their day and month recur, every year. A multi-day event has an `end_day`; an event with no `start_time` is all-day and shows as a bar across the top of the day.
- `goals` — long-term and short-term goals, with `area` and `term` (`long-term` / `short-term`), a progress value, a `next_step`, and a `sort_order`. Tasks link to a goal with `goal_id` on `tasks`.
- `notes` — free notes, one per day (the Notes section next to Tasks).
- `journal_entries` — the Journal, one entry per day (`day`, `content`, `stickers`).

All five tables have Row Level Security enabled, owner-only: every row carries a `user_id`, and the policies only let the signed-in owner read or write rows where `user_id` is their id — or rows with no `user_id` yet, which the app claims for them on first sign-in. Unauthenticated users get nothing. Re-running `schema.sql` is safe: it uses `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` and `ON CONFLICT DO NOTHING` for the starter goals, so it adds missing columns without overwriting existing data.

## Commit messages

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): description` — imperative, lowercase, no trailing period, subject around 50 characters, with a body after a blank line (wrapped at ~72 characters) explaining what changed and why, when it needs one. One logical change per commit, no vague messages like "fix stuff".

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `chore`.

```
feat(tabs): add Other life tab
fix(week): hide empty-state text under the Work block
docs(readme): expand the build journal and principles
```

Good commit messages matter here because this repo is also an interview portfolio: the history should show, at a glance, what was built, in what order, and why.

## Build journal

**The idea (1 December 2026).** A planner that was actually mine — to keep track of what I do, what I need to do, and my goals, with room to grow later with agents. Plan first, analyse the plan, reach a conclusion, then take action. The home page: a week across the top like a calendar, with that day's events, then a deeper dive into today below it. Hosting: GitHub for the code, Vercel to put it live, so I can open it on my phone and add it to my home screen. Database: a small hosted database, so it remembers everything and stays in sync across phone and laptop — not hosted on a laptop, which would only work when that laptop was on. I picked Supabase (hosted Postgres, free tier) over Vercel's own Postgres, because it is easier for login and for growing later with agents.

**Naming.** Short, one-word names around planning and keeping on track, including Romanian words — I liked **Pas** ("step") and did not like **Orar** — and the feeling I wanted: making big, daunting tasks easier to digest by splitting them up — inspirational, feel-good. **Chose the name: Ease. Chose the tagline: Ease — big days, bite-sized** (no full stop). The description was refined along the way: it is not about "tasks you can actually do" — the purpose is to ease mental load, stay organised, be efficient and inspired, get time back, and feel empowered. Other tagline ideas kept: "Untangle your day, one small step at a time" and "Calm the chaos, bloom at your own pace."

**Setup.** Created the public repo https://github.com/nicoleanca/ease (`ease`, public, README, Node `.gitignore`, MIT license, default branch `main`) so it can be shown in interviews; created the Vercel project `ease2026`; created the Supabase project `ease`, region Central EU (Frankfurt), project ref `vupxmqlqnfplcjwvpygf`. Project URL and anon key go into Vercel as environment variables, never into the code; the `service_role` key is never shared or committed.

**v1 (1 December 2026).** Next.js + Supabase, week strip on top, Today in depth below, tasks and goals. It went live at https://ease2026.vercel.app the same day.

**v2 — the redesign (1 December 2026).** v1 was very plain, so v2 was a proper redesign: Tailwind CSS + shadcn/ui, Warm Minimal (warm cream with sage), picked from a preview with three moods; a handwritten "ease" logo (lowercase) that writes itself once on first load; modular sections; life areas with a colour each; a Week / Month toggle; and a gamified Today tile (progress ring, streak, reward after each bite-sized task, Atomic Habits style). Two honest fixes from the build: Vercel was first connected to the wrong repo and to a static-site preset, so the first deployment failed with "No Output Directory named 'public' found" — fixed by reconnecting Vercel to the right repo and adding `vercel.json` with `{"framework": "nextjs"}`. And a live goal was renamed with a SQL `UPDATE`, because re-running `schema.sql` does not overwrite existing rows.

**After v2 (1–2 December 2026).** In short, in order: Chores became a life-area tab and every task got an area, with Other as the catch-all at the end; a Birthdays tab was added; the calendar became the focal point — a tall day timeline with hours, Today / Week / Month views, recurring tasks with a time, duration and follow-on, and Work as a thin line on the right; Today became one compact tile above Tasks and Notes, following the selected period; tasks could be moved between days in the Week view; tasks, notes and goals were made to really persist to Supabase (the old insert retry stripped the title on failure, so items vanished on refresh — now the retry strips only the column the database names, and failed writes show a banner and revert on screen); a Health area was added for doctors appointments; birthdays were imported from Apple Calendar and now only show on the day itself; a "Feeling extra productive?" section was added after Goals, with suggestions computed from the data (areas with no long-term goal, goals to review, areas untouched lately); Google sign-in was added, with owner-only Row Level Security and existing rows claimed on first sign-in; and a Journal was added at the bottom, looking like an open book, with stickers for a productive day. Pushes are on hold until I say push, and every push gets a Conventional Commits message.

**What is next.** Analytics and SEO (Vercel Analytics first, then Google Analytics), a small AI helper — to think through first — for small tasks like adding events it expects, handling the "Feeling extra productive?" suggestions, and reminders like booking classes or ordering food; and customisable life areas, so areas can be renamed, added and removed instead of being fixed.

<!-- deploy trigger: Vercel reconnected to nicoleanca/ease on 2026-12-01 -->
