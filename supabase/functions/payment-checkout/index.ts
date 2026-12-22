// Starts a payment. Receives { plan }, returns { url }: MyFatoorah's page.
// The price comes from the `plans` table, never from the browser.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { account, caller, cors, db, json, SUPABASE_URL } from "../_shared/server.ts";
import { createInvoice } from "../_shared/myfatoorah.ts";

/**
 * Where people return after paying. Always the live site, even when testing
 * from localhost, which MyFatoorah doesn't accept as a return address.
 */
const RETURN_URL = "https://gym-tracker-noumansyed.vercel.app/premium";
const MAX_UNPAID_PER_HOUR = 10;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const user = await caller(req);
  if (!user?.email) return json({ error: "Please sign in first" }, 401);

  const acct = account();
  if (!acct) return json({ error: "Payments aren't set up yet" }, 503);

  const body = await req.json().catch(() => null);
  if (typeof body?.plan !== "string") return json({ error: "Choose a plan" }, 400);

  try {
    const { data: plan, error: planError } = await db
      .from("plans")
      .select("id, amount, currency, days")
      .eq("id", body.plan)
      .eq("active", true)
      .maybeSingle();
    if (planError) throw planError;
    if (!plan) return json({ error: "That plan isn't available" }, 404);

    const { count, error: countError } = await db
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .neq("status", "paid")
      .gt("created_at", new Date(Date.now() - 3_600_000).toISOString());
    if (countError) throw countError;
    if ((count ?? 0) >= MAX_UNPAID_PER_HOUR) {
      return json({ error: "Too many tries. Please wait an hour and try again." }, 429);
    }

    const { data: payment, error: payError } = await db
      .from("payments")
      .insert({
        user_id: user.id,
        plan_id: plan.id,
        amount: plan.amount,
        currency: plan.currency,
        days: plan.days,
        live_mode: acct.live,
      })
      .select("id")
      .single();
    if (payError) throw payError;

    try {
      const invoice = await createInvoice(acct, {
        paymentId: payment.id,
        amount: Number(plan.amount),
        currency: plan.currency,
        email: user.email,
        webhookUrl: `${SUPABASE_URL}/functions/v1/payment-webhook`,
        returnUrl: RETURN_URL,
      });

      // Must be saved before anyone pays: it's how the webhook finds this.
      const { error } = await db
        .from("payments")
        .update({ invoice_id: invoice.invoiceId })
        .eq("id", payment.id);
      if (error) throw error;
      return json({ url: invoice.url });
    } catch (e) {
      await db.from("payments").update({ status: "failed" }).eq("id", payment.id);
      throw e;
    }
  } catch (e) {
    console.error("payment-checkout failed:", (e as Error).message);
    return json({ error: "Couldn't start the payment. Please try again." }, 502);
  }
});
