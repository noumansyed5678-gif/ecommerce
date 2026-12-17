-- A "reader" role: a view-only account that can see every user's workouts
-- and photos but can't log, change or delete anything.

alter table public.user_roles drop constraint user_roles_role_check;
alter table public.user_roles
  add constraint user_roles_role_check check (role in ('admin', 'reader'));

create function private.is_reader()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'reader'
  );
$$;

-- Admins and readers can see everyone's data.
create function private.can_view_all()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role in ('admin', 'reader')
  );
$$;

revoke execute on function private.is_reader(), private.can_view_all() from public, anon;
grant execute on function private.is_reader(), private.can_view_all() to authenticated;

-- Reading everyone's workouts: admins and readers.
alter policy "Admins read all workouts" on public.workouts
  using ((select private.can_view_all()));
alter policy "Admins read all workout exercises" on public.workout_exercises
  using ((select private.can_view_all()));
alter policy "Admins read all exercise sets" on public.exercise_sets
  using ((select private.can_view_all()));
alter policy "Admins read all workouts" on public.workouts
  rename to "Admins and readers read all workouts";
alter policy "Admins read all workout exercises" on public.workout_exercises
  rename to "Admins and readers read all workout exercises";
alter policy "Admins read all exercise sets" on public.exercise_sets
  rename to "Admins and readers read all exercise sets";

-- Readers can't write anything. Restrictive rules apply on top of every
-- other rule, including the "own data" ones.
create policy "Readers can't add workouts" on public.workouts
  as restrictive for insert to authenticated
  with check (not (select private.is_reader()));
create policy "Readers can't change workouts" on public.workouts
  as restrictive for update to authenticated
  using (not (select private.is_reader()));
create policy "Readers can't delete workouts" on public.workouts
  as restrictive for delete to authenticated
  using (not (select private.is_reader()));

create policy "Readers can't add workout exercises" on public.workout_exercises
  as restrictive for insert to authenticated
  with check (not (select private.is_reader()));
create policy "Readers can't change workout exercises" on public.workout_exercises
  as restrictive for update to authenticated
  using (not (select private.is_reader()));
create policy "Readers can't delete workout exercises" on public.workout_exercises
  as restrictive for delete to authenticated
  using (not (select private.is_reader()));

create policy "Readers can't add exercise sets" on public.exercise_sets
  as restrictive for insert to authenticated
  with check (not (select private.is_reader()));
create policy "Readers can't change exercise sets" on public.exercise_sets
  as restrictive for update to authenticated
  using (not (select private.is_reader()));
create policy "Readers can't delete exercise sets" on public.exercise_sets
  as restrictive for delete to authenticated
  using (not (select private.is_reader()));

create policy "Readers can't upload files" on storage.objects
  as restrictive for insert to authenticated
  with check (not (select private.is_reader()));
create policy "Readers can't change files" on storage.objects
  as restrictive for update to authenticated
  using (not (select private.is_reader()));
create policy "Readers can't delete files" on storage.objects
  as restrictive for delete to authenticated
  using (not (select private.is_reader()));

-- The user list: now for admins and readers, with each user's role.
drop function public.admin_list_users();

create function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  role text,
  workout_count bigint,
  photo_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_view_all() then
    raise exception 'Only admins and readers can list users' using errcode = '42501';
  end if;
  return query
    select
      u.id,
      u.email::text,
      u.created_at,
      u.last_sign_in_at,
      (select r.role from public.user_roles r where r.user_id = u.id),
      (select count(*) from public.workouts w where w.user_id = u.id),
      (select count(*) from public.workouts w where w.user_id = u.id and w.photo_url is not null)
    from auth.users u
    order by u.created_at;
end;
$$;

revoke execute on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- Setting a role: admin, reader, or null for a normal user. Admins only,
-- and the last admin can't be demoted.
drop function public.admin_set_admin(uuid, boolean);

create function public.admin_set_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can change roles' using errcode = '42501';
  end if;
  if p_role is not null and p_role not in ('admin', 'reader') then
    raise exception 'Unknown role %', p_role using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'That user does not exist' using errcode = 'P0002';
  end if;

  -- One role change at a time, so two admins demoting each other at the
  -- same moment can't leave the app with none.
  lock table public.user_roles in share row exclusive mode;

  if p_role is distinct from 'admin'
     and exists (select 1 from public.user_roles where user_id = p_user_id and role = 'admin')
     and (select count(*) from public.user_roles where role = 'admin') <= 1 then
    raise exception 'You can''t remove the last admin. Make someone else admin first.'
      using errcode = 'P0001';
  end if;

  if p_role is null then
    delete from public.user_roles where user_id = p_user_id;
  else
    insert into public.user_roles (user_id, role)
    values (p_user_id, p_role)
    on conflict (user_id) do update set role = excluded.role;
  end if;
end;
$$;

revoke execute on function public.admin_set_role(uuid, text) from public, anon;
grant execute on function public.admin_set_role(uuid, text) to authenticated;
