// Shared by the three Tap functions: replies, secrets, and the database.

import { createClient } from "npm:@supabase/supabase-js@2";
import type { TapCharge } from "./tap.ts";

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

/** The Tap secret key (sk_test_… or sk_live_…), kept in Supabase secrets. */
export const tapSecret = () => Deno.env.get("TAP_SECRET_KEY")?.trim();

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

/** Saves what Tap says about a charge. Null if the charge isn't ours. */
export async function applyCharge(c: TapCharge): Promise<string | null> {
  const { data, error } = await db.rpc("apply_tap_charge", {
    p_charge_id: c.id,
    p_tap_status: c.status,
    p_amount: c.amount,
    p_currency: c.currency,
  });
  if (error) throw new Error(error.message);
  return data;
}
