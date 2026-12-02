-- Ease — Supabase schema (v2.23 — Journal, an open book at the bottom)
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
  -- Who owns this row (Supabase Auth user id). Null = created before
  -- sign-in; the app claims those rows for Nicole on first sign-in.
  user_id uuid references auth.users (id) on delete cascade,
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
  user_id uuid references auth.users (id) on delete cascade,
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
  user_id uuid references auth.users (id) on delete cascade,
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
-- v2.21 migration: owner of each row (Supabase Auth user id). The
-- app stamps user_id on every insert and claims rows that have
-- none on first sign-in, so Nicole's existing data is not lost.
alter table public.tasks add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.events add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.goals add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.notes add column if not exists user_id uuid references auth.users (id) on delete cascade;

-- v2.16 migration: ADD COLUMN IF NOT EXISTS for EVERY column the
-- app writes, so one full run of this file fixes a live DB built
-- from individual SQL lines. That is how the live DB was built —
-- Nicole ran the small blocks, never the whole file — so it never
-- got tasks.area or events.area: task edits then failed with
-- "Could not find the 'area' column of 'tasks' in the schema
-- cache", the whole edit reverted, and the task kept its old
-- colour and place on the calendar. The London holiday seed below
-- also never landed, so the Work line still showed Wed–Fri of the
-- London trip. The CREATE TABLEs above are no-ops on an existing
-- DB and the ALTERs above only covered columns added after v1;
-- these cover the rest, including the v1 columns themselves, so
-- after one full run nothing the app writes can be missing.
alter table public.tasks add column if not exists title text not null default '';
alter table public.tasks add column if not exists done boolean not null default false;
alter table public.tasks add column if not exists due_date date;
alter table public.events add column if not exists title text not null default '';
alter table public.events add column if not exists day date;
alter table public.events add column if not exists start_time time;
alter table public.events add column if not exists end_time time;
alter table public.events add column if not exists notes text;
alter table public.goals add column if not exists title text not null default '';
alter table public.goals add column if not exists description text;
alter table public.goals add column if not exists progress int not null default 0;
alter table public.goals add column if not exists next_step text;
alter table public.notes add column if not exists content text not null default '';
alter table public.notes add column if not exists day date;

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
  user_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
-- The upsert in the app (`onConflict: "day"`) needs a unique
-- constraint on day. Databases created with the v1 schema have no
-- such constraint (CREATE TABLE IF NOT EXISTS is a no-op there),
-- so add it as an index — without it, saving a per-day note failed
-- with "no unique or exclusion constraint matching the ON CONFLICT
-- specification" and the note never reached the database.
create unique index if not exists notes_day_unique on public.notes (day);

-- Journal: one entry per day (day -> content + stickers), the open
-- book at the bottom of the page. Separate from `notes` (the short
-- per-day note next to Tasks) — the Journal is the longer-form
-- record of what she did that day and her thoughts about it.
-- stickers is a small set of emoji ids (star, flower, sun, heart,
-- leaf, medal) for a productive day, picked by Nicole herself.
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  content text not null default '',
  stickers text[] not null default '{}',
  user_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists journal_entries_day_unique on public.journal_entries (day);
-- Migration for live databases created before v2.23.
alter table public.journal_entries add column if not exists stickers text[] not null default '{}';
alter table public.journal_entries add column if not exists user_id uuid references auth.users (id) on delete cascade;
-- Notes section (v2.11, v2.13): free notes have a title and are
-- not tied to a day, so day is no longer required. Notes have no
-- area — they are just random thoughts, untied to any tile. If an
-- area column was added by an earlier version, drop it.
alter table public.notes add column if not exists title text;
alter table public.notes drop column if exists area;
alter table public.notes alter column day drop not null;

-- Row Level Security on, owner-only (v2.21 — Google sign-in).
-- The old v1 policies let anyone with the anon key read/write
-- these tables; they are dropped here. Only the signed-in owner
-- (auth.uid()) can read or write her own rows. Rows with no
-- user_id yet (created before sign-in) are still readable and
-- updatable, so the app can claim them for her on first sign-in —
-- but only an update that sets user_id to her own id passes, so
-- nobody can claim (or steal) anyone else's rows. Inserts must
-- stamp user_id = auth.uid(). Unauthenticated (anon) users get
-- nothing: the app shows them the sign-in screen instead.
alter table public.tasks enable row level security;
alter table public.events enable row level security;
alter table public.goals enable row level security;
alter table public.notes enable row level security;
alter table public.journal_entries enable row level security;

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

drop policy if exists "anon all journal_entries" on public.journal_entries;
drop policy if exists "own journal_entries" on public.journal_entries;
create policy "own journal_entries" on public.journal_entries
  for all to authenticated
  using (user_id = auth.uid() or user_id is null)
  with check (user_id = auth.uid());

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

-- Birthdays imported from Nicole's Apple Calendar Birthdays
-- calendar. Only the day and month repeat each year, so the year
-- here (2027) is just a placeholder date. Gabriela Bff's 29th
-- Birthday is listed twice in Apple Calendar — it is seeded once.
-- Mamaie's birthday (4 Dec) is deliberately NOT here — Mamaie has
-- died, and Nicole asked for her birthday to be removed.
insert into public.events (title, day, start_time, area, is_birthday) select 'Razvan Oracle', '2027-03-17', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Razvan Oracle');
insert into public.events (title, day, start_time, area, is_birthday) select 'Harry''s 31st Birthday', '2027-04-08', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Harry''s 31st Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Costin Ro', '2027-05-12', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Costin Ro');
insert into public.events (title, day, start_time, area, is_birthday) select 'Rares Oracle', '2027-05-12', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Rares Oracle');
insert into public.events (title, day, start_time, area, is_birthday) select 'Irina', '2027-05-16', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Irina');
insert into public.events (title, day, start_time, area, is_birthday) select 'Tata', '2027-05-21', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Tata');
insert into public.events (title, day, start_time, area, is_birthday) select 'Horatiul', '2027-05-24', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Horatiul');
insert into public.events (title, day, start_time, area, is_birthday) select 'Lexi', '2027-05-26', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Lexi');
insert into public.events (title, day, start_time, area, is_birthday) select 'Nicole Anca''s 28th Birthday', '2027-06-01', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Nicole Anca''s 28th Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Natasha Mcr', '2027-06-14', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Natasha Mcr');
insert into public.events (title, day, start_time, area, is_birthday) select 'Tataru', '2027-06-17', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Tataru');
insert into public.events (title, day, start_time, area, is_birthday) select 'Adrian G Oracle', '2027-07-01', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Adrian G Oracle');
insert into public.events (title, day, start_time, area, is_birthday) select 'Iulia Margarit', '2027-07-04', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Iulia Margarit');
insert into public.events (title, day, start_time, area, is_birthday) select 'Iustina Matei Mcr', '2027-07-07', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Iustina Matei Mcr');
insert into public.events (title, day, start_time, area, is_birthday) select 'Matei Manchester', '2027-07-30', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Matei Manchester');
insert into public.events (title, day, start_time, area, is_birthday) select 'Meri Peri', '2027-08-20', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Meri Peri');
insert into public.events (title, day, start_time, area, is_birthday) select 'Mama', '2027-08-30', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Mama');
insert into public.events (title, day, start_time, area, is_birthday) select 'Ana', '2027-09-10', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Ana');
insert into public.events (title, day, start_time, area, is_birthday) select 'Crissy', '2027-09-26', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Crissy');
insert into public.events (title, day, start_time, area, is_birthday) select 'Lori', '2027-09-27', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Lori');
insert into public.events (title, day, start_time, area, is_birthday) select 'Rares'' 27th Birthday', '2027-09-28', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Rares'' 27th Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Mihai Anca''s 37th Birthday', '2027-10-13', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Mihai Anca''s 37th Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Gabriela Bff''s 29th Birthday', '2027-10-22', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Gabriela Bff''s 29th Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Mihai Vechi''s 31st Birthday', '2027-10-28', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Mihai Vechi''s 31st Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Dabu', '2027-10-29', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Dabu');
insert into public.events (title, day, start_time, area, is_birthday) select 'Sacha''s 30th Birthday', '2027-11-17', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Sacha''s 30th Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Brind''s 28th Birthday', '2027-11-24', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Brind''s 28th Birthday');
insert into public.events (title, day, start_time, area, is_birthday) select 'Danutz''s 29th Birthday', '2027-11-25', null, 'Birthdays', true where not exists (select 1 from public.events where title = 'Danutz''s 29th Birthday');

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
