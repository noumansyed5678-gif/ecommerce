// Premium and payments, shared by the website and the phone app. Reading
// goes straight to the database; paying goes through the edge functions,
// which hold the MyFatoorah keys.

import type { SupabaseClient } from "@supabase/supabase-js";

export type Plan = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  days: number;
};

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type Payment = {
  id: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  /** False for payments made in test mode: no real money moved. */
  liveMode: boolean;
  invoiceId: string | null;
  createdAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  /** Who paid; only in the admin list. Null if the account was deleted. */
  email?: string | null;
};

/** How many payments the lists load at a time. */
export const PAYMENTS_PAGE = 20;

/** "KWD 1.500": three decimals for dinars, two for most others. */
export const fmtMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    currencyDisplay: "code",
  }).format(amount);

export async function fetchPlans(sb: SupabaseClient): Promise<Plan[]> {
  const { data, error } = await sb
    .from("plans")
    .select("id, name, amount, currency, days")
    .order("days");
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({ ...p, amount: Number(p.amount) }));
}

const PAYMENT_COLUMNS =
  "id, amount, currency, status, live_mode, invoice_id, created_at, period_start, period_end";

type PaymentRow = {
  id: string;
  amount: number | string;
  currency: string;
  status: PaymentStatus;
  live_mode: boolean;
  invoice_id: string | null;
  created_at: string;
  period_start: string | null;
  period_end: string | null;
  email?: string | null;
};

const toPayment = (p: PaymentRow): Payment => ({
  id: p.id,
  amount: Number(p.amount),
  currency: p.currency,
  status: p.status,
  liveMode: p.live_mode,
  invoiceId: p.invoice_id,
  createdAt: p.created_at,
  periodStart: p.period_start,
  periodEnd: p.period_end,
  email: p.email,
});

/** A page of the person's payments, newest first, made before `before`. */
export async function fetchPayments(
  sb: SupabaseClient,
  userId: string,
  before?: string,
): Promise<Payment[]> {
  let query = sb
    .from("payments")
    .select(PAYMENT_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(PAYMENTS_PAGE);
  if (before) query = query.lt("created_at", before);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data ?? []) as PaymentRow[]).map(toPayment);
}

/** A page of everyone's payments, newest first. Admins only. */
export async function fetchAllPayments(
  sb: SupabaseClient,
  before?: string,
): Promise<Payment[]> {
  const { data, error } = await sb.rpc("admin_list_payments", {
    p_before: before ?? null,
    p_limit: PAYMENTS_PAGE,
  });
  if (error) throw new Error(error.message);
  return ((data ?? []) as PaymentRow[]).map(toPayment);
}

/** When Premium ends, or null if the person doesn't have it now. */
export async function fetchPremiumUntil(
  sb: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await sb
    .from("payments")
    .select("period_end")
    .eq("user_id", userId)
    .eq("status", "paid")
    .gt("period_end", new Date().toISOString())
    .order("period_end", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.period_end ?? null;
}

/** Calls an edge function, passing on the message it gives when it refuses. */
async function invoke<T>(
  sb: SupabaseClient,
  name: string,
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await sb.functions.invoke<T>(name, { body });
  if (error) {
    const reply = await (error.context as Response | undefined)
      ?.json?.()
      .catch(() => null);
    throw new Error(reply?.error ?? "Can't reach the payment service.");
  }
  return data as T;
}

/** Starts a payment and returns MyFatoorah's payment page. */
export const startCheckout = async (sb: SupabaseClient, plan: string) =>
  (await invoke<{ url: string }>(sb, "payment-checkout", { plan })).url;

/** Asks MyFatoorah how a payment went, and saves the answer. */
export const confirmPayment = async (sb: SupabaseClient, paymentId: string) =>
  (
    await invoke<{ status: PaymentStatus }>(sb, "payment-confirm", {
      payment_id: paymentId,
    })
  ).status;
