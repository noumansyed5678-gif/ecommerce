// MyFatoorah (webhook version 2) calls this when a payment or refund
// changes, even if the person closed the payment page. Nobody is signed in
// here, so a message counts only if it was signed with our webhook secret.
// Payments are then looked up at MyFatoorah, and that answer is what gets
// saved, so an old, replayed message can't change anything.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { account, applyRefund, applyResult, json, webhookSecret } from "../_shared/server.ts";
import {
  getPayment,
  isPaymentId,
  isSigned,
  PAYMENT_CHANGED,
  textToSign,
  type WebhookEvent,
} from "../_shared/myfatoorah.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const acct = account();
  const secret = webhookSecret();
  if (!acct || !secret) return json({ error: "Payments aren't set up yet" }, 503);

  const event: WebhookEvent | null = await req.json().catch(() => null);
  if (!event || typeof event !== "object") return json({ error: "Not an event" }, 400);

  const text = textToSign(event);
  // Other kinds of event (payouts, disputes…): nothing to do.
  if (text === null) return json({ received: true });

  if (!(await isSigned(text, req.headers.get("myfatoorah-signature"), secret))) {
    console.warn("payment-webhook: bad signature");
    return json({ error: "Bad signature" }, 401);
  }

  try {
    let status: string | null;
    if (event.Event?.Code === PAYMENT_CHANGED) {
      const id = event.Data?.Transaction?.PaymentId;
      if (!isPaymentId(id)) return json({ error: "No payment id" }, 400);
      status = await applyResult(await getPayment(acct, id));
    } else {
      const invoice = event.Data?.ReferencedInvoice;
      const left = invoice?.RemainingValueInBaseCurrency;
      const full = left != null && left !== "" && Number(left) <= 0;
      // Partial or cancelled refunds leave Premium as it is.
      if (event.Data?.Refund?.Status !== "REFUNDED" || !full) {
        return json({ received: true });
      }
      status = await applyRefund(String(invoice?.Id));
    }
    if (!status) console.warn("payment-webhook: not our invoice");
    return json({ received: true });
  } catch (e) {
    // An error status makes MyFatoorah send the message again.
    console.error("payment-webhook failed:", (e as Error).message);
    return json({ error: "Try again later" }, 500);
  }
});
