-- Ease — Supabase schema (v2.9 — Tasks post-it note, drag-to-reorder)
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
alter table public.events add column if not exists is_birthday boolean not null default false;
alter table public.goals add column if not exists area text not null default 'Personal events';
alter table public.goals add column if not exists term text not null default 'long-term' check (term in ('long-term', 'short-term'));

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  content text not null default '',
  day date not null,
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
