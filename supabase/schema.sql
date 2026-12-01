-- Ease — Supabase schema (v2.11 — aligned widths, Notes section)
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
-- Notes section (v2.11): free notes have a title and an optional
-- area, and are not tied to a day, so day is no longer required.
alter table public.notes add column if not exists title text;
alter table public.notes add column if not exists area text;
alter table public.notes alter column day drop not null;

-- Notes holds two things: per-day notes (a day, no title — the
-- Today tile's "How the day went", one per day) and free notes (a
-- title + a line or two, no day — the Notes section). A free note's
-- area is optional; a note with an area shows under its tile.
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text,
  content text not null default '',
  area text,
  day date,
  created_at timestamptz not null default now(),
  unique (day)
);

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
insert into public.goals (title, description, progress, next_step, area, term) values
  ('Creative atelier', 'Pottery, painting, embroidery, bead bracelets, keychains and tiles — a calm space away from corporate stress.', 10, 'Book one pottery session for myself', 'Creative', 'long-term'),
  ('Psychology degree', 'A psychology bachelor''s (licenta) in Bucharest, IFR, at Spiru Haret or Titu Maiorescu — and work with children one day.', 5, 'Compare the IFR timetables for Spiru Haret and Titu Maiorescu', 'Personal events', 'long-term'),
  ('Apartment', 'My own apartment in Bucharest: reorganising, redecorating, keeping it tidy, and general household chores.', 20, 'Turn the balcony into a creative space', 'Chores', 'long-term'),
  ('Product Owner / Project Manager', 'Move from engineering into a delivery / product role.', 30, 'Add one GenO Scrum Master story to the CV', 'Work', 'long-term')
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

insert into public.tasks (title, due_date, start_time, duration_minutes, recurrence, frequency, follow_up, area, sort_order)
select 'Walk Cora (morning)', '2026-12-07', '08:00', 15, 'daily', 'daily', 'Feed Cora', 'Cora', 10
where not exists (select 1 from public.tasks where title = 'Walk Cora (morning)');

insert into public.tasks (title, due_date, start_time, duration_minutes, recurrence, frequency, follow_up, area, sort_order)
select 'Walk Cora (evening)', '2026-12-07', '18:30', 30, 'daily', 'daily', 'Feed Cora', 'Cora', 20
where not exists (select 1 from public.tasks where title = 'Walk Cora (evening)');

insert into public.tasks (title, due_date, start_time, duration_minutes, recurrence, frequency, area, sort_order)
select 'Check in for BA878', '2026-12-05', '18:50', 15, 'one-off', 'one-off', 'Holiday', 30
where not exists (select 1 from public.tasks where title = 'Check in for BA878');
