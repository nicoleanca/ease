-- Ease — Supabase schema (v2.15 — per-day Notes, Health tile, persistence fixes)
-- Run this in Supabase: SQL Editor → New query → paste → Run.
-- It is safe to run more than once (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / DROP POLICY IF EXISTS).

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  done boolean not null default false,
  due_date date,
  area text not null default 'Personal events',
  -- Chores are tasks whose area is 'Chores' (household chores for the
  -- Apartment goal); is_chore marks the same thing, and frequency says
  -- how often the chore happens (daily / weekly / one-off).
  is_chore boolean not null default false,
  -- Recurrence is ONE field, not two: `frequency` (chores) and
  -- `recurrence` are the same value — one-off / daily / weekly.
  -- A daily task (e.g. walking Cora) recurs every day from due_date;
  -- weekly recurs on the same weekday. start_time is the optional
  -- time of day: with a time the task shows on the day timeline at
  -- that time; without one it is an untimed to-do. done_dates tracks
  -- per-day completion of recurring tasks, so ticking off today's
  -- walk does not tick off tomorrow's.
  frequency text check (frequency in ('daily', 'weekly', 'one-off')),
  recurrence text check (recurrence in ('one-off', 'daily', 'weekly')) not null default 'one-off',
  start_time time,
  -- How long the task takes, in minutes (e.g. Cora's morning walk
  -- is 15 min, the evening walk 30 min). follow_up is the "then …"
  -- step right after it, e.g. "Feed Cora" after a walk.
  duration_minutes int check (duration_minutes > 0 and duration_minutes <= 720),
  follow_up text,
  done_dates date[] not null default '{}',
  -- Manual order on the Tasks post-it note (10, 20, 30 …).
  sort_order int,
  -- The goal this task belongs to, if any — it shows in that goal's
  -- next-step dropdown (past / current / future).
  goal_id uuid references public.goals (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  day date not null,
  -- Last day of a multi-day event (e.g. a holiday spanning 27 Nov –
  -- 6 Dec). Null for a one-day event.
  end_day date,
  start_time time,
  end_time time,
  notes text,
  area text not null default 'Personal events',
  -- Birthdays are events with area 'Birthdays' (is_birthday marks the
  -- same thing). Only the day and month recur, every year.
  is_birthday boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  progress int not null default 0 check (progress >= 0 and progress <= 100),
  next_step text,
  area text not null default 'Personal events',
  term text not null default 'long-term' check (term in ('long-term', 'short-term')),
  -- Manual order in the Goals list (10, 20, 30 …), within each term.
  sort_order int,
  created_at timestamptz not null default now()
);

-- v2 migration for databases created with the v1 schema.
alter table public.tasks add column if not exists area text not null default 'Personal events';
alter table public.tasks add column if not exists is_chore boolean not null default false;
alter table public.tasks add column if not exists frequency text check (frequency in ('daily', 'weekly', 'one-off'));
alter table public.tasks add column if not exists recurrence text check (recurrence in ('one-off', 'daily', 'weekly')) not null default 'one-off';
alter table public.tasks add column if not exists start_time time;
alter table public.tasks add column if not exists done_dates date[] not null default '{}';
alter table public.tasks add column if not exists duration_minutes int check (duration_minutes > 0 and duration_minutes <= 720);
alter table public.tasks add column if not exists follow_up text;
alter table public.tasks add column if not exists sort_order int;
alter table public.events add column if not exists area text not null default 'Personal events';
alter table public.events add column if not exists end_day date;
alter table public.events add column if not exists is_birthday boolean not null default false;
alter table public.goals add column if not exists area text not null default 'Personal events';
alter table public.goals add column if not exists term text not null default 'long-term' check (term in ('long-term', 'short-term'));
alter table public.goals add column if not exists sort_order int;
alter table public.tasks add column if not exists goal_id uuid references public.goals (id) on delete set null;

-- Notes holds one note per day (day -> content). The Notes section
-- IS the selected day's note — no free area, no title, no area.
-- `title` is only legacy (old titled cards / the old free area),
-- kept so old rows can be migrated, not for new notes.
-- The table is created BEFORE the ALTERs below: the old file ran
-- the ALTERs first, so on a fresh database they errored ("relation
-- does not exist") before the table existed.
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text,
  content text not null default '',
  day date,
  created_at timestamptz not null default now()
);
-- The upsert in the app (`onConflict: "day"`) needs a unique
-- constraint on day. Databases created with the v1 schema have no
-- such constraint (CREATE TABLE IF NOT EXISTS is a no-op there),
-- so add it as an index — without it, saving a per-day note failed
-- with "no unique or exclusion constraint matching the ON CONFLICT
-- specification" and the note never reached the database.
create unique index if not exists notes_day_unique on public.notes (day);
-- Notes section (v2.11, v2.13): free notes have a title and are
-- not tied to a day, so day is no longer required. Notes have no
-- area — they are just random thoughts, untied to any tile. If an
-- area column was added by an earlier version, drop it.
alter table public.notes add column if not exists title text;
alter table public.notes drop column if exists area;
alter table public.notes alter column day drop not null;

-- Row Level Security on, with permissive anon policies for v1.
-- NOTE: this means anyone with the anon key can read/write these tables.
-- That is acceptable for a first personal version, but the next step is
-- Google sign-in and tighter RLS (only the signed-in owner can access rows).
alter table public.tasks enable row level security;
alter table public.events enable row level security;
alter table public.goals enable row level security;
alter table public.notes enable row level security;

drop policy if exists "anon all tasks" on public.tasks;
create policy "anon all tasks" on public.tasks
  for all to anon using (true) with check (true);

drop policy if exists "anon all events" on public.events;
create policy "anon all events" on public.events
  for all to anon using (true) with check (true);

drop policy if exists "anon all goals" on public.goals;
create policy "anon all goals" on public.goals
  for all to anon using (true) with check (true);

drop policy if exists "anon all notes" on public.notes;
create policy "anon all notes" on public.notes
  for all to anon using (true) with check (true);

-- Starter goals, so the Goals section is not empty on first use.
-- Note: this insert does NOT overwrite goals already in the table. To rename
-- the live v1 goal 'Grandparents'' apartment', run the UPDATE in the README.
insert into public.goals (title, description, progress, next_step, area, term, sort_order) values
  ('Creative atelier', 'Pottery, painting, embroidery, bead bracelets, keychains and tiles — a calm space away from corporate stress.', 10, 'Book one pottery session for myself', 'Creative', 'long-term', 10),
  ('Psychology degree', 'A psychology bachelor''s (licenta) in Bucharest, IFR, at Spiru Haret or Titu Maiorescu — and work with children one day.', 5, 'Compare the IFR timetables for Spiru Haret and Titu Maiorescu', 'Personal events', 'long-term', 20),
  ('Apartment', 'My own apartment in Bucharest: reorganising, redecorating, keeping it tidy, and general household chores.', 20, 'Turn the balcony into a creative space', 'Chores', 'long-term', 30),
  ('Product Owner / Project Manager', 'Move from engineering into a delivery / product role.', 30, 'Add one GenO Scrum Master story to the CV', 'Work', 'long-term', 40)
on conflict do nothing;

-- Starter sample events and tasks: Nicole's London trip, 27 Nov –
-- 6 Dec 2026, the BA878 flight home, the check-in reminder, and
-- Cora's walks from when she is back in Romania on 7 Dec. Each
-- insert only runs if no row with the same title exists yet, so
-- re-running this file never duplicates them — and they never
-- overwrite live rows.
insert into public.events (title, day, end_day, start_time, area)
select 'London', '2026-11-27', '2026-12-06', null, 'Holiday'
where not exists (select 1 from public.events where title = 'London');

insert into public.events (title, day, start_time, notes, area)
select 'BA878 · London Heathrow → Bucharest', '2026-12-06', '18:50', 'Terminal 3. Arrives 00:05 Mon 7 Dec, Bucharest (OTP).', 'Holiday'
where not exists (select 1 from public.events where title = 'BA878 · London Heathrow → Bucharest');

-- From Nicole's Apple Calendar, 27 Nov – 14 Dec 2026. Public
-- holidays are NOT added as events — the public-holiday bar covers
-- them (St Andrew 30 Nov, National Day 1 Dec). Each event carries
-- its area, so it shows in the right tile colour and filter.
insert into public.events (title, day, start_time, end_time, area)
select 'Dinner kent chris', '2026-11-28', '19:00', '20:00', 'Personal events'
where not exists (select 1 from public.events where title = 'Dinner kent chris');

insert into public.events (title, day, start_time, end_time, notes, area)
select 'Threesix Intermediate (Women''s only)', '2026-11-30', '18:30', '19:20', '32 Shipwright Street, London', 'Sport'
where not exists (select 1 from public.events where title = 'Threesix Intermediate (Women''s only)');

insert into public.events (title, day, start_time, end_time, area)
select 'Psiho', '2026-12-14', '13:00', '14:00', 'Health'
where not exists (select 1 from public.events where title = 'Psiho');

insert into public.tasks (title, due_date, start_time, duration_minutes, recurrence, frequency, follow_up, area, sort_order)
select 'Walk Cora (morning)', '2026-12-07', '08:00', 15, 'daily', 'daily', 'Feed Cora', 'Cora', 10
where not exists (select 1 from public.tasks where title = 'Walk Cora (morning)');

insert into public.tasks (title, due_date, start_time, duration_minutes, recurrence, frequency, follow_up, area, sort_order)
select 'Walk Cora (evening)', '2026-12-07', '18:30', 30, 'daily', 'daily', 'Feed Cora', 'Cora', 20
where not exists (select 1 from public.tasks where title = 'Walk Cora (evening)');

insert into public.tasks (title, due_date, start_time, duration_minutes, recurrence, frequency, area, sort_order)
select 'Check in for BA878', '2026-12-05', '18:50', 15, 'one-off', 'one-off', 'Holiday', 30
where not exists (select 1 from public.tasks where title = 'Check in for BA878');

-- Sample tasks linked to the Apartment goal, so its next-step
-- dropdown shows past (done), current (the next step) and future.
insert into public.tasks (title, due_date, done, area, sort_order, goal_id)
select 'Clear the old wardrobes', '2026-11-20', true, 'Chores', 40, (select id from public.goals where title = 'Apartment')
where not exists (select 1 from public.tasks where title = 'Clear the old wardrobes');

insert into public.tasks (title, due_date, area, sort_order, goal_id)
select 'Turn the balcony into a creative space', '2026-12-07', 'Chores', 50, (select id from public.goals where title = 'Apartment')
where not exists (select 1 from public.tasks where title = 'Turn the balcony into a creative space');

insert into public.tasks (title, due_date, area, sort_order, goal_id)
select 'Sketch the balcony layout', '2026-12-08', 'Chores', 60, (select id from public.goals where title = 'Apartment')
where not exists (select 1 from public.tasks where title = 'Sketch the balcony layout');
