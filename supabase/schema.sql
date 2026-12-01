-- Ease — Supabase schema (v1)
-- Run this in Supabase: SQL Editor → New query → paste → Run.
-- It is safe to run more than once (IF NOT EXISTS / DROP POLICY IF EXISTS).

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  done boolean not null default false,
  due_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  day date not null,
  start_time time,
  end_time time,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  progress int not null default 0 check (progress >= 0 and progress <= 100),
  next_step text,
  created_at timestamptz not null default now()
);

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
insert into public.goals (title, description, progress, next_step) values
  ('Creative atelier', 'Pottery, painting, embroidery, bead bracelets, keychains and tiles — a calm space away from corporate stress.', 10, 'Book one pottery session for myself'),
  ('Psychology degree', 'A psychology bachelor''s (licenta) in Bucharest, IFR, at Spiru Haret or Titu Maiorescu — and work with children one day.', 5, 'Compare the IFR timetables for Spiru Haret and Titu Maiorescu'),
  ('Grandparents'' apartment', 'Slowly doing up the old apartment on a low budget: wardrobe, bathroom, balcony as a creative space.', 20, 'Measure the bedroom wall for the IKEA PAX wardrobe'),
  ('Product Owner / Project Manager', 'Move from engineering into a delivery / product role.', 30, 'Add one GenO Scrum Master story to the CV')
on conflict do nothing;
