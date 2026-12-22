// Starts a payment. Receives { plan }, returns { url }: Tap's payment page.
// The price comes from the `plans` table, never from the browser.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { caller, cors, db, json, SUPABASE_URL, tapSecret } from "../_shared/server.ts";
import { createCharge } from "../_shared/tap.ts";

/** Where people may be sent back to after paying. */
const SITES = [
  "https://gym-tracker-noumansyed.vercel.app",
  "http://localhost:3000",
];
const MAX_UNPAID_PER_HOUR = 10;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const user = await caller(req);
  if (!user?.email) return json({ error: "Please sign in first" }, 401);

  const secret = tapSecret();
  if (!secret) return json({ error: "Payments aren't set up yet" }, 503);

  const body = await req.json().catch(() => null);
  if (typeof body?.plan !== "string") return json({ error: "Choose a plan" }, 400);

  try {
    const { data: plan, error: planError } = await db
      .from("plans")
      .select("id, name, amount, currency, days")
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
        live_mode: secret.startsWith("sk_live_"),
      })
      .select("id")
      .single();
    if (payError) throw payError;

    const origin = req.headers.get("Origin") ?? "";
    const site = SITES.includes(origin) ? origin : SITES[0];

    try {
      const charge = await createCharge(secret, {
        paymentId: payment.id,
        amount: Number(plan.amount),
        currency: plan.currency,
        description: `Gym Tracker ${plan.name}, ${plan.days} days`,
        email: user.email,
        webhookUrl: `${SUPABASE_URL}/functions/v1/tap-webhook`,
        returnUrl: `${site}/premium`,
      });
      const url = charge.transaction?.url;
      if (!url) throw new Error("Tap sent no payment page");

      // Must be saved before anyone pays: it's how the webhook finds this.
      const { error } = await db
        .from("payments")
        .update({ tap_charge_id: charge.id, tap_status: charge.status })
        .eq("id", payment.id);
      if (error) throw error;
      return json({ url });
    } catch (e) {
      await db.from("payments").update({ status: "failed" }).eq("id", payment.id);
      throw e;
    }
  } catch (e) {
    console.error("tap-checkout failed:", (e as Error).message);
    return json({ error: "Couldn't start the payment. Please try again." }, 502);
  }
});
