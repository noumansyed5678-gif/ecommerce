-- Gym Tracker: workouts, their exercises, and each exercise's sets.
-- Every row belongs to a signed-in user; row level security keeps
-- each person's workouts private to them.

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  position integer not null,
  name text not null,
  unique (workout_id, position)
);

create table public.exercise_sets (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null
    references public.workout_exercises (id) on delete cascade,
  position integer not null,
  kg numeric(6, 2) not null default 0 check (kg >= 0),
  reps integer not null default 0 check (reps >= 0),
  done boolean not null default false,
  unique (exercise_id, position)
);

create index workouts_user_started_idx
  on public.workouts (user_id, started_at desc);
create index workout_exercises_name_idx
  on public.workout_exercises (name);

alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.exercise_sets enable row level security;

-- workouts: owner only
create policy "Own workouts" on public.workouts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- exercises: only inside the user's own workouts
create policy "Own workout exercises" on public.workout_exercises
  for all to authenticated
  using (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())
  ));

-- sets: only inside the user's own exercises
create policy "Own exercise sets" on public.exercise_sets
  for all to authenticated
  using (exists (
    select 1 from public.workout_exercises e
    join public.workouts w on w.id = e.workout_id
    where e.id = exercise_id and w.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workout_exercises e
    join public.workouts w on w.id = e.workout_id
    where e.id = exercise_id and w.user_id = (select auth.uid())
  ));
