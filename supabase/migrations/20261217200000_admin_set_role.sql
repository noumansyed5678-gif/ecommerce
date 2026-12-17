-- Lets admins make other users admin, or remove admin, from the Admin page.
-- Only admins can call it, and the last admin can never be removed, so the
-- app always keeps at least one.
create function public.admin_set_admin(p_user_id uuid, p_admin boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can change roles' using errcode = '42501';
  end if;

  -- One role change at a time, so two admins removing each other at the
  -- same moment can't leave the app with none.
  lock table public.user_roles in share row exclusive mode;

  if p_admin then
    if not exists (select 1 from auth.users where id = p_user_id) then
      raise exception 'That user does not exist' using errcode = 'P0002';
    end if;
    insert into public.user_roles (user_id, role)
    values (p_user_id, 'admin')
    on conflict (user_id) do nothing;
  else
    if (select count(*) from public.user_roles where role = 'admin') <= 1
       and exists (select 1 from public.user_roles where user_id = p_user_id and role = 'admin') then
      raise exception 'You can''t remove the last admin. Make someone else admin first.'
        using errcode = 'P0001';
    end if;
    delete from public.user_roles where user_id = p_user_id;
  end if;
end;
$$;

revoke execute on function public.admin_set_admin(uuid, boolean) from public, anon;
grant execute on function public.admin_set_admin(uuid, boolean) to authenticated;
