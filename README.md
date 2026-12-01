# Ease

**Ease — big days, bite-sized.**

**Live app: https://ease2026.vercel.app**

- GitHub repo: https://github.com/nicoleanca/ease
- Vercel project: https://vercel.com/nicoles-projects-9ab3c94b/ease2026

Ease is a calm personal planner that eases mental load and keeps you organised, turning big daunting days and goals into bite-sized steps, so you get time back, feel inspired, and empowered.

> Built with Muse, Meta's personal AI agent, as a planning and building partner — from the first idea, through naming and branding, to the live app.

## What it does (v2)

- **Warm Minimal design** — warm cream background, sage green actions, soft pastel accents, built with Tailwind CSS + shadcn/ui. A handwritten "Ease" logo writes itself once when the page first loads, then stays still.
- **Life tabs** — All, Work, Sport, Other, Creative, Holiday, Personal events, Chores, and Cora (my dog). Tap a tab and the week, Today, tasks and goals filter to just that part of life. Everything is user-inputted — no hardcoded tasks or goals.
- **Every task has an area** — Work, Sport, Other, Creative, Holiday, Personal events, Chores or Cora. No uncategorised tasks: when you add a task you pick its area (it defaults to the tab you have open), and an old task with no area is flagged "Needs an area". Tasks that don't fit anywhere go under Other.
- **Week / Month toggle** — at the top, next to the calendar heading, a Week / Month toggle switches between the two views. **Week** is a summary of everything together, colour-coded per life area, with a legend; left/right arrows move between past, present and future weeks, and a Today button jumps back to the current week. **Month** is the whole-month calendar, colour-coded the same way, with its own month arrows and the selected day highlighted. Only one view is shown at a time.
- **Today, in one tile** — a to-do list to cross off, with a progress ring, an "x of y done" counter and a streak. Gamified the Atomic Habits way: after every bite-sized task you get a small reward prompt — for example, walk Cora after a task you didn't enjoy — so finishing a step trains your brain to do more.
- **Chores is a life-area tab** — not a separate tile. Tap Chores and the week, Today, tasks and goals filter to household chores for the Apartment goal: reorganising, redecorating, keeping it tidy. Add a chore with how often it happens (daily / weekly / one-off), tick it off, and get the same small Atomic Habits reward as a task. Chores are tasks with area "Chores", stored in the `tasks` table (marked `is_chore`), so running `supabase/schema.sql` again adds the two new columns.
- **Goals, long-term and short-term** — progress bars, a slider to update progress, and a next step for each goal. Add a goal with its area and term.
- **Modular home page** — Week, Today, Tasks and Goals are separate sections, built so they can be reordered, hidden and customised later. Chores is a life-area tab, not a section.

Data is saved in Supabase (hosted Postgres) so it stays in sync across phone and laptop. If Supabase isn't configured yet, the app falls back to saving on the device only, and says so on screen.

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

- Frontend: Next.js (App Router, JavaScript), React, Tailwind CSS + shadcn/ui, mobile-first
- Hosting: Vercel, auto-deploying from GitHub
- Database: Supabase (Postgres)
- Auth: planned — Google sign-in, so only the owner can see tasks and goals. Until then, v2 uses permissive anon RLS policies (see the note in `supabase/schema.sql`).
- Accessibility: semantic landmarks, visible focus rings, 44px+ tap targets, labelled inputs, keyboard-navigable week strip and tabs, reduced-motion respected.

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
- **Chose the tagline: Ease — big days, bite-sized.**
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
- Project URL and anon key go into Vercel as environment variables (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`), never into the code.
- The `service_role` key is never shared or committed.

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
- The handwritten "Ease" logo writes itself once when the page first loads, then stays still.
- The home page is modular — Week, Today, Tasks, Goals as separate sections — so I can reorder, hide and customise them later.
- Everything is user-inputted, with long-term and short-term goals, and tabs for each part of my life: Work, Sport, Other, Creative, Holiday, Personal events, Chores, and Cora (my dog).
- The week strip is a colour-coded summary of everything, with arrows to move between weeks, and a Week / Month toggle next to the heading to switch to the whole-month view.
- Today is one tile: a to-do list to cross off, gamified with a progress ring, a streak, and a small reward after each bite-sized task — Atomic Habits style, e.g. walk Cora after a task I didn't enjoy.
- The "Grandparents' apartment" goal is now my own apartment, called **Apartment** — reorganising, redecorating, keeping it tidy, household chores. The IKEA PAX wardrobe is done, so its next step is turning the balcony into a creative space.
- Fixed a v1 bug: the Work 9:00–18:00 block no longer shows "No events yet for this day" underneath it.
- Added **Chores as a life-area tab** (with its own terracotta colour in the legend and week dots): household chores for the Apartment goal, with daily / weekly / one-off frequency, ticked off with the same small reward as a task. A chore is a task with area "Chores", stored in the `tasks` table (marked `is_chore`), so running `supabase/schema.sql` again adds the two new columns. Every task now needs an area — the add-task form asks for one (defaulting to the open tab), and old tasks without an area are flagged "Needs an area".

<!-- deploy trigger: Vercel reconnected to nicoleanca/ease on 2026-12-01 -->
