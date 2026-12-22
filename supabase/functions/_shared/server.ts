// Shared by the payment functions: replies, secrets, and the database.

import { createClient } from "npm:@supabase/supabase-js@2";
import type { Account, InvoiceResult } from "./myfatoorah.ts";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const secret = (name: string) => Deno.env.get(name)?.trim();

/** The MyFatoorah account from Supabase secrets; test mode unless told otherwise. */
export function account(): Account | null {
  const apiKey = secret("MYFATOORAH_API_KEY");
  return apiKey ? { apiKey, live: secret("MYFATOORAH_LIVE") === "true" } : null;
}

export const webhookSecret = () => secret("MYFATOORAH_WEBHOOK_SECRET");

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;

/** Full database access: only for these functions, never for a browser. */
export const db = createClient(
  SUPABASE_URL,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

/** The signed-in person making the request, or null. */
export async function caller(req: Request) {
  const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  return data.user;
}

/** Saves how an invoice is doing. Null if the invoice isn't ours. */
export async function applyResult(r: InvoiceResult): Promise<string | null> {
  const { data, error } = await db.rpc("apply_payment_result", {
    p_invoice_id: r.invoiceId,
    p_result: r.result,
    p_provider_status: r.providerStatus,
    p_amount: r.amount,
    p_currency: r.currency,
  });
  if (error) throw new Error(error.message);
  return data;
}

/** Ends the Premium an invoice paid for. Null if the invoice isn't ours. */
export async function applyRefund(invoiceId: string): Promise<string | null> {
  const { data, error } = await db.rpc("apply_payment_refund", {
    p_invoice_id: invoiceId,
  });
  if (error) throw new Error(error.message);
  return data;
}
