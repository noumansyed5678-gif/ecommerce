// Called by the website when someone comes back from MyFatoorah's page.
// Receives { payment_id }, returns { status }. It asks MyFatoorah directly,
// so the result shows at once even if the webhook is slow. The link itself
// proves nothing: anyone can type a payment id into the address bar.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { account, applyResult, caller, cors, db, json } from "../_shared/server.ts";
import { getPayment, isPaymentId } from "../_shared/myfatoorah.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const user = await caller(req);
  if (!user) return json({ error: "Please sign in first" }, 401);

  const acct = account();
  if (!acct) return json({ error: "Payments aren't set up yet" }, 503);

  const id = (await req.json().catch(() => null))?.payment_id;
  if (!isPaymentId(id)) return json({ error: "Unknown payment" }, 400);

  try {
    const result = await getPayment(acct, id);
    const { data: own, error } = await db
      .from("payments")
      .select("id")
      .eq("invoice_id", result.invoiceId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!own) return json({ error: "Unknown payment" }, 404);

    return json({ status: await applyResult(result) });
  } catch (e) {
    console.error("payment-confirm failed:", (e as Error).message);
    return json({ error: "Couldn't check the payment just now." }, 502);
  }
});
