-- Authorization: an "admin" role on top of sign-in.
-- Normal users keep seeing and changing only their own data. Admins can
-- also see every user's workouts and delete any workout or progress photo.

-- Who has which role. Roles are only granted from the dashboard / SQL:
-- the website can read a user's own role but never write one.
create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

create policy "Read own role" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

-- The admin check lives outside the public API schema so it can't be
-- called over the REST API, only used inside policies and functions.
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Admins can read everyone's workouts, exercises and sets...
create policy "Admins read all workouts" on public.workouts
  for select to authenticated
  using ((select private.is_admin()));

create policy "Admins read all workout exercises" on public.workout_exercises
  for select to authenticated
  using ((select private.is_admin()));

create policy "Admins read all exercise sets" on public.exercise_sets
  for select to authenticated
  using ((select private.is_admin()));

-- ...and delete any workout (its exercises and sets go with it).
create policy "Admins delete any workout" on public.workouts
  for delete to authenticated
  using ((select private.is_admin()));

-- Admins can delete any progress photo (deleting needs read access too).
create policy "Admins read progress photo records" on storage.objects
  for select to authenticated
  using (bucket_id = 'progress-photos' and (select private.is_admin()));

create policy "Admins delete progress photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'progress-photos' and (select private.is_admin()));

-- The admin page's list of users. Emails live in auth.users, which the
-- website can't read, so this runs with owner rights after checking that
-- the caller is an admin.
create function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  is_admin boolean,
  workout_count bigint,
  photo_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can list users' using errcode = '42501';
  end if;
  return query
    select
      u.id,
      u.email::text,
      u.created_at,
      u.last_sign_in_at,
      exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'admin'),
      (select count(*) from public.workouts w where w.user_id = u.id),
      (select count(*) from public.workouts w where w.user_id = u.id and w.photo_url is not null)
    from auth.users u
    order by u.created_at;
end;
$$;

revoke execute on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- Clears a workout's photo link after an admin deletes the photo. Admins
-- get no general update rule on workouts: this is the only change they
-- can make to someone else's workout.
create function public.admin_remove_photo_link(p_workout_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can remove photos' using errcode = '42501';
  end if;
  update public.workouts set photo_url = null where id = p_workout_id;
end;
$$;

revoke execute on function public.admin_remove_photo_link(uuid) from public, anon;
grant execute on function public.admin_remove_photo_link(uuid) to authenticated;
