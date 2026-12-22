// Talking to MyFatoorah's v3 API (https://docs.myfatoorah.com). No Supabase
// in here, so it can be tested on its own: see myfatoorah.test.ts.

export type Account = { apiKey: string; live: boolean };

/** The live address is for accounts registered in Kuwait. */
const apiUrl = (a: Account) =>
  a.live ? "https://api.myfatoorah.com" : "https://apitest.myfatoorah.com";

/** What we need to know about an invoice, in our own words. */
export type InvoiceResult = {
  invoiceId: string;
  result: "paid" | "failed" | "pending";
  providerStatus: string;
  amount: number;
  currency: string;
};

type PaymentDetails = {
  Invoice: { Id: string | number; Status: string };
  Transaction?: { Status?: string } | null;
  Amount: { BaseCurrency: string; ValueInBaseCurrency: string | number };
};

type WebhookData = {
  Invoice?: { Id?: unknown; Status?: unknown; ExternalIdentifier?: unknown };
  Transaction?: { Status?: unknown; PaymentId?: unknown };
  Refund?: { Id?: unknown; Status?: unknown };
  Amount?: { ValueInBaseCurrency?: unknown };
  ReferencedInvoice?: { Id?: unknown; RemainingValueInBaseCurrency?: unknown };
};
export type WebhookEvent = { Event?: { Code?: unknown }; Data?: WebhookData };

export const PAYMENT_CHANGED = 1;
export const REFUND_CHANGED = 2;

/** Payment ids go into a URL, so only accept plain letters and digits. */
export const isPaymentId = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9]{5,60}$/.test(v);

export function readDetails(d: PaymentDetails): InvoiceResult {
  const invoice = String(d.Invoice.Status).toUpperCase();
  const attempt = String(d.Transaction?.Status ?? "").toUpperCase();
  return {
    invoiceId: String(d.Invoice.Id),
    // The invoice decides: one invoice can have a failed try, then a paid one.
    result:
      invoice === "PAID"
        ? "paid"
        : invoice === "CANCELED" || ["FAILED", "CANCELED"].includes(attempt)
          ? "failed"
          : "pending",
    providerStatus: attempt ? `${invoice}/${attempt}` : invoice,
    amount: Number(String(d.Amount.ValueInBaseCurrency).replace(/,/g, "")),
    currency: d.Amount.BaseCurrency,
  };
}

/**
 * The text MyFatoorah signs: certain fields in a set order for each kind of
 * event, with empty values left blank. Null for events we don't use.
 */
export function textToSign({ Event, Data: d }: WebhookEvent): string | null {
  const fields: [string, unknown][] | null =
    Event?.Code === PAYMENT_CHANGED
      ? [
          ["Invoice.Id", d?.Invoice?.Id],
          ["Invoice.Status", d?.Invoice?.Status],
          ["Transaction.Status", d?.Transaction?.Status],
          ["Transaction.PaymentId", d?.Transaction?.PaymentId],
          ["Invoice.ExternalIdentifier", d?.Invoice?.ExternalIdentifier],
        ]
      : Event?.Code === REFUND_CHANGED
        ? [
            ["Refund.Id", d?.Refund?.Id],
            ["Refund.Status", d?.Refund?.Status],
            ["Amount.ValueInBaseCurrency", d?.Amount?.ValueInBaseCurrency],
            ["ReferencedInvoice.Id", d?.ReferencedInvoice?.Id],
          ]
        : null;
  return fields?.map(([k, v]) => `${k}=${v ?? ""}`).join(",") ?? null;
}

/** True when the webhook was signed with our webhook secret key. */
export async function isSigned(
  text: string,
  signature: string | null,
  secret: string,
): Promise<boolean> {
  if (!signature) return false;
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = Uint8Array.from(atob(signature), (c) => c.charCodeAt(0));
  } catch {
    return false; // not base64
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  // `verify` compares in constant time.
  return crypto.subtle.verify("HMAC", key, bytes, enc.encode(text));
}

async function call(a: Account, path: string, init: RequestInit = {}) {
  const res = await fetch(`${apiUrl(a)}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${a.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(20_000),
  });
  const reply = await res.json().catch(() => null);
  if (!res.ok || !reply?.Data) {
    const why = reply?.ValidationErrors?.map(
      (e: { Name?: string; Error?: string }) => `${e.Name}: ${e.Error}`,
    ).join("; ");
    throw new Error(
      `MyFatoorah answered ${res.status}: ${why || reply?.Message || "no details"}`,
    );
  }
  return reply.Data;
}

/** What MyFatoorah says about a payment right now. */
export const getPayment = async (a: Account, paymentId: string) =>
  readDetails(await call(a, `/v3/payments/${paymentId}`));

/** Creates an invoice; send the person to its `url` to pay. */
export async function createInvoice(
  a: Account,
  p: {
    paymentId: string;
    amount: number;
    currency: string;
    email: string;
    webhookUrl: string;
    returnUrl: string;
  },
): Promise<{ invoiceId: string; url: string }> {
  const data = await call(a, "/v3/payments", {
    method: "POST",
    headers: { "Idempotency-Key": p.paymentId },
    // No PaymentMethod: the page offers every method the account has.
    body: JSON.stringify({
      Order: {
        Amount: p.amount,
        Currency: p.currency,
        ExternalIdentifier: p.paymentId,
      },
      Customer: { Name: p.email.split("@")[0], Email: p.email },
      IntegrationUrls: { Redirection: p.returnUrl, Webhook: p.webhookUrl },
      Language: "EN",
    }),
  });
  if (!data.InvoiceId || !data.PaymentURL) {
    throw new Error("MyFatoorah sent no payment page");
  }
  return { invoiceId: String(data.InvoiceId), url: data.PaymentURL };
}
