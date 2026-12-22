-- Payments now go through MyFatoorah (https://www.myfatoorah.com) instead
-- of Tap. Column and function names no longer mention the provider.

alter table public.payments rename column tap_charge_id to invoice_id;
alter table public.payments rename column tap_status to provider_status;

drop function public.apply_tap_charge(text, text, numeric, text);

-- Records how an invoice is doing, and starts Premium the first time it is
-- paid. p_result is 'paid', 'failed' or 'pending'. Safe to call any number
-- of times and in any order: webhooks repeat, and the return page checks
-- the same invoice. A failed try can still be followed by a paid one.
-- Returns the payment's status, or null if the invoice isn't one of ours.
create function public.apply_payment_result(
  p_invoice_id text,
  p_result text,
  p_provider_status text,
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
  if p_result is null or p_result not in ('paid', 'failed', 'pending') then
    raise exception 'Unknown result %', p_result using errcode = '22023';
  end if;

  select * into pay from public.payments where invoice_id = p_invoice_id;
  if not found then
    return null;
  end if;

  -- One at a time per person, so two payments can't get the same 30 days.
  perform pg_advisory_xact_lock(hashtextextended(coalesce(pay.user_id, pay.id)::text, 0));
  select * into pay from public.payments where id = pay.id for update;

  -- Paid and refunded are final here; refunds have their own function.
  if pay.status in ('paid', 'refunded') then
    return pay.status;
  end if;

  if p_result = 'paid' then
    if p_amount is null or p_amount < pay.amount or p_currency is distinct from pay.currency then
      raise exception 'Invoice % was paid with a different amount or currency', p_invoice_id
        using errcode = '22023';
    end if;

    select greatest(now(), max(period_end)) into starts
    from public.payments
    where user_id = pay.user_id and status = 'paid';

    update public.payments
    set status = 'paid', provider_status = p_provider_status, paid_at = now(),
        period_start = starts, period_end = starts + make_interval(days => pay.days)
    where id = pay.id;
  else
    update public.payments
    set status = p_result, provider_status = p_provider_status
    where id = pay.id;
  end if;
  return p_result;
end;
$$;

-- Ends the Premium an invoice paid for, after it was refunded in full.
create function public.apply_payment_refund(p_invoice_id text)
returns text
language sql
security invoker
set search_path = ''
as $$
  update public.payments
  set status = 'refunded', provider_status = 'REFUNDED'
  where invoice_id = p_invoice_id
  returning status;
$$;

revoke execute on function public.apply_payment_result(text, text, text, numeric, text) from public, anon, authenticated;
revoke execute on function public.apply_payment_refund(text) from public, anon, authenticated;
grant execute on function public.apply_payment_result(text, text, text, numeric, text) to service_role;
grant execute on function public.apply_payment_refund(text) to service_role;
