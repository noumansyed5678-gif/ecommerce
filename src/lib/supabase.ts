"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** The browser Supabase client. Only call it from event handlers or effects. */
export function supabase(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      throw new Error(
        "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      );
    }
    client = createClient(url, key, {
      auth: { persistSession: true, detectSessionInUrl: true },
    });
  }
  return client;
}

export const MEDIA_BUCKET = "media";
/** Matches the bucket's file_size_limit. */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
