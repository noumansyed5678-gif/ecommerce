-- Premium, paid for through Tap (https://www.tap.company).
-- One payment gives Premium for the plan's number of days; paying again
-- while it's active adds the days to the end.
--
-- People can only read their own payments. Every write goes through the
-- edge functions (tap-checkout, tap-confirm, tap-webhook), which use the
-- service role, so nobody can give themselves Premium.

create table public.plans (
  id text primary key,
  name text not null,
  amount numeric(12, 3) not null check (amount >= 0.1),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  days int not null check (days > 0),
  active boolean not null default true
);

insert into public.plans (id, name, amount, currency, days)
values ('premium-30', 'Premium', 1.500, 'KWD', 30);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  -- Kept without an owner if the account is deleted: it's a money record.
  user_id uuid references auth.users (id) on delete set null,
  plan_id text not null references public.plans (id),
  -- Copied from the plan, so later price changes don't alter old payments.
  amount numeric(12, 3) not null,
  currency text not null,
  days int not null,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'refunded')),
  -- False for payments made with a Tap test key: no real money moved.
  live_mode boolean not null,
  tap_charge_id text unique,
  tap_status text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  period_start timestamptz,
  period_end timestamptz,
  check (status <> 'paid' or (paid_at is not null and period_start is not null and period_end is not null))
);

create index payments_user_id_created_at_idx on public.payments (user_id, created_at desc);
create index payments_plan_id_idx on public.payments (plan_id);

alter table public.plans enable row level security;
alter table public.payments enable row level security;

revoke all on public.plans, public.payments from anon, authenticated;
grant select on public.plans, public.payments to authenticated;
grant select, insert, update on public.payments to service_role;
grant select on public.plans to service_role;

create policy "Signed-in users see plans on sale" on public.plans
  for select to authenticated using (active);
create policy "Users read own payments" on public.payments
  for select to authenticated using (user_id = (select auth.uid()));

-- Records what Tap says about a charge, and starts Premium the first time
-- it is paid. Safe to call any number of times and in any order: Tap can
-- repeat a webhook, and the return page checks the same charge.
-- Returns the payment's status, or null if the charge isn't one of ours.
create function public.apply_tap_charge(
  p_charge_id text,
  p_tap_status text,
  p_amount numeric,
  p_currency text
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  pay public.payments;
  starts timestamptz;
begin
  select * into pay from public.payments where tap_charge_id = p_charge_id;
  if not found then
    return null;
  end if;

  -- One at a time per person, so two payments can't get the same 30 days.
  perform pg_advisory_xact_lock(hashtextextended(coalesce(pay.user_id, pay.id)::text, 0));
  select * into pay from public.payments where id = pay.id for update;

  if p_amount is distinct from pay.amount or p_currency is distinct from pay.currency then
    raise exception 'Charge % is for a different amount or currency', p_charge_id
      using errcode = '22023';
  end if;

  -- A refunded payment stays refunded, even if an old "paid" arrives late.
  if pay.status = 'refunded' then
    return pay.status;
  end if;

  if p_tap_status = 'CAPTURED' then
    if pay.status <> 'paid' then
      select greatest(now(), max(period_end)) into starts
      from public.payments
      where user_id = pay.user_id and status = 'paid';

      update public.payments
      set status = 'paid', tap_status = p_tap_status, paid_at = now(),
          period_start = starts, period_end = starts + make_interval(days => pay.days)
      where id = pay.id;
    end if;
    return 'paid';
  end if;

  if pay.status = 'paid' then
    -- Paid, then cancelled by the shop before the money settled.
    if p_tap_status = 'VOID' then
      update public.payments set status = 'refunded', tap_status = p_tap_status where id = pay.id;
      return 'refunded';
    end if;
    return pay.status;
  end if;

  if p_tap_status in ('ABANDONED', 'CANCELLED', 'FAILED', 'DECLINED', 'RESTRICTED', 'VOID', 'TIMEDOUT') then
    update public.payments set status = 'failed', tap_status = p_tap_status where id = pay.id;
    return 'failed';
  end if;

  -- INITIATED, UNKNOWN, or anything new: not decided yet.
  update public.payments set tap_status = p_tap_status where id = pay.id;
  return pay.status;
end;
$$;

revoke execute on function public.apply_tap_charge(text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.apply_tap_charge(text, text, numeric, text) to service_role;
