// Tap calls this when a charge changes, even if the person closed the
// payment page. Nobody is signed in here, so the message is trusted only if:
//   1. its `hashstring` header was signed with our Tap secret key, and
//   2. Tap's own API confirms the charge (its answer is what gets saved,
//      so an old, replayed message can't change anything).

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { applyCharge, json, tapSecret } from "../_shared/server.ts";
import { getCharge, isChargeId, isFromTap } from "../_shared/tap.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const secret = tapSecret();
  if (!secret) return json({ error: "Payments aren't set up yet" }, 503);

  const body = await req.json().catch(() => null);
  if (!isChargeId(body?.id)) return json({ error: "Not a charge" }, 400);

  if (!(await isFromTap(body, req.headers.get("hashstring"), secret))) {
    console.warn("tap-webhook: bad signature for", body.id);
    return json({ error: "Bad signature" }, 401);
  }

  try {
    const status = await applyCharge(await getCharge(secret, body.id));
    if (!status) console.warn("tap-webhook: not our charge", body.id);
    return json({ received: true });
  } catch (e) {
    // An error status tells Tap the message wasn't handled.
    console.error("tap-webhook failed:", (e as Error).message);
    return json({ error: "Try again later" }, 500);
  }
});
