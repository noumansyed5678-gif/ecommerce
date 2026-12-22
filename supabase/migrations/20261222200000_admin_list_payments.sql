-- Everyone's payments with their emails, newest first, for the admin page.
-- Admins only: readers can see workouts, but not who paid what.
-- Pass the last row's created_at as p_before to get the next page.
create function public.admin_list_payments(
  p_before timestamptz default null,
  p_limit int default 20
)
returns table (
  id uuid,
  email text,
  amount numeric,
  currency text,
  status text,
  live_mode boolean,
  invoice_id text,
  created_at timestamptz,
  period_start timestamptz,
  period_end timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can see all payments' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.amount, p.currency, p.status, p.live_mode,
           p.invoice_id, p.created_at, p.period_start, p.period_end
    from public.payments p
    left join auth.users u on u.id = p.user_id
    where p_before is null or p.created_at < p_before
    order by p.created_at desc
    limit least(greatest(coalesce(p_limit, 20), 1), 100);
end;
$$;

revoke execute on function public.admin_list_payments(timestamptz, int) from public, anon;
grant execute on function public.admin_list_payments(timestamptz, int) to authenticated;

create index payments_created_at_idx on public.payments (created_at desc);
