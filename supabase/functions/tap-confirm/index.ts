// Called by the website when someone comes back from Tap's payment page.
// Receives { charge_id }, returns { status }. It asks Tap directly, so the
// result shows at once even if the webhook is slow. The link itself proves
// nothing: anyone can type a charge id into the address bar.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { applyCharge, caller, cors, db, json, tapSecret } from "../_shared/server.ts";
import { getCharge, isChargeId } from "../_shared/tap.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const user = await caller(req);
  if (!user) return json({ error: "Please sign in first" }, 401);

  const secret = tapSecret();
  if (!secret) return json({ error: "Payments aren't set up yet" }, 503);

  const id = (await req.json().catch(() => null))?.charge_id;
  if (!isChargeId(id)) return json({ error: "Unknown payment" }, 400);

  try {
    const { data: payment, error } = await db
      .from("payments")
      .select("id")
      .eq("tap_charge_id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!payment) return json({ error: "Unknown payment" }, 404);

    return json({ status: await applyCharge(await getCharge(secret, id)) });
  } catch (e) {
    console.error("tap-confirm failed:", (e as Error).message);
    return json({ error: "Couldn't check the payment just now." }, 502);
  }
});
