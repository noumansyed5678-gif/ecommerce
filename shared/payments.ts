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
  createdAt: string;
  periodEnd: string | null;
};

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

/** The person's latest payments, newest first. */
export async function fetchPayments(
  sb: SupabaseClient,
  userId: string,
): Promise<Payment[]> {
  const { data, error } = await sb
    .from("payments")
    .select("id, amount, currency, status, created_at, period_end")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({
    id: p.id,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status,
    createdAt: p.created_at,
    periodEnd: p.period_end,
  }));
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
