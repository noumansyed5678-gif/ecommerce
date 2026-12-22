// Talking to Tap (https://developers.tap.company). No Supabase in here, so
// it can be tested on its own: see tap.test.ts.

const API = "https://api.tap.company/v2";

export type TapCharge = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  transaction?: { url?: string; created?: string | number };
  reference?: { gateway?: string; payment?: string };
};

/** Charge ids go into a URL, so only accept the shape Tap uses. */
export const isChargeId = (v: unknown): v is string =>
  typeof v === "string" && /^chg_[A-Za-z0-9_]{5,100}$/.test(v);

const THREE_DECIMALS = ["KWD", "BHD", "OMR", "JOD"];

/** The amount as Tap signs it: 1.5 KWD is "1.500", 1.5 SAR is "1.50". */
export const formatAmount = (amount: number, currency: string) =>
  Number(amount).toFixed(THREE_DECIMALS.includes(currency) ? 3 : 2);

/** The text Tap signs for a charge webhook. */
export const stringToSign = (c: TapCharge) =>
  `x_id${c.id}` +
  `x_amount${formatAmount(c.amount, c.currency)}` +
  `x_currency${c.currency}` +
  `x_gateway_reference${c.reference?.gateway ?? ""}` +
  `x_payment_reference${c.reference?.payment ?? ""}` +
  `x_status${c.status}` +
  `x_created${c.transaction?.created ?? ""}`;

/**
 * True when the webhook's `hashstring` header was made with our secret key,
 * so the message really comes from Tap.
 */
export async function isFromTap(
  charge: TapCharge,
  hashstring: string | null,
  secret: string,
): Promise<boolean> {
  if (!hashstring || !/^[0-9a-f]{64}$/i.test(hashstring)) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signature = Uint8Array.from(hashstring.match(/../g)!, (h) =>
    parseInt(h, 16),
  );
  // `verify` compares in constant time.
  return crypto.subtle.verify(
    "HMAC",
    key,
    signature,
    enc.encode(stringToSign(charge)),
  );
}

async function call(
  secret: string,
  path: string,
  init: RequestInit = {},
): Promise<TapCharge> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !isChargeId(data?.id)) {
    const e = data?.errors?.[0];
    throw new Error(
      `Tap answered ${res.status}: ${e?.code ?? ""} ${e?.description ?? "no details"}`,
    );
  }
  return data;
}

/** What Tap says about a charge right now. */
export const getCharge = (secret: string, id: string) =>
  call(secret, `/charges/${id}`);

/** Starts a charge; send the person to its `transaction.url` to pay. */
export const createCharge = (
  secret: string,
  c: {
    paymentId: string;
    amount: number;
    currency: string;
    description: string;
    email: string;
    webhookUrl: string;
    returnUrl: string;
  },
) =>
  call(secret, "/charges", {
    method: "POST",
    body: JSON.stringify({
      amount: c.amount,
      currency: c.currency,
      customer_initiated: true,
      threeDSecure: true,
      save_card: false,
      description: c.description,
      reference: {
        transaction: c.paymentId,
        order: c.paymentId,
        idempotent: c.paymentId,
      },
      // Tap requires a first name; the app only knows the email.
      customer: { first_name: c.email.split("@")[0], email: c.email },
      // Every payment method switched on in the Tap account (KNET, cards…).
      source: { id: "src_all" },
      post: { url: c.webhookUrl },
      redirect: { url: c.returnUrl },
    }),
  });
