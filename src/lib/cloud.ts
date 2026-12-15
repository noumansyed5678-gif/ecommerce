"use client";

import { supabase } from "./supabase";
import type { Workout } from "./workouts";

export const PHOTO_BUCKET = "progress-photos";
/** Matches the bucket's file_size_limit. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/**
 * Checks a picked file before uploading. Returns a polite message when it
 * can't be used, or null when it's fine.
 */
export function photoProblem(file: File): string | null {
  if (!file.type.startsWith("image/")) {
    return `Sorry, “${file.name}” isn't a photo. Please pick an image (JPG, PNG, WebP or HEIC).`;
  }
  if (file.size > MAX_PHOTO_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return `Sorry, that photo is ${mb} MB. Please pick one under 5 MB.`;
  }
  return null;
}

/** Uploads a progress photo and returns its public link. */
export async function uploadProgressPhoto(file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext || "jpg"}`;
  const bucket = supabase().storage.from(PHOTO_BUCKET);
  const { error } = await bucket.upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return bucket.getPublicUrl(path).data.publicUrl;
}

/** Saves a finished workout as a row in the Supabase workouts table. */
export async function saveWorkoutRow(w: Workout): Promise<void> {
  const { error } = await supabase()
    .from("workouts")
    .insert({
      name: w.name,
      started_at: w.startedAt,
      finished_at: w.finishedAt ?? null,
      photo_url: w.photoUrl ?? null,
    });
  if (error) throw new Error(error.message);
}

/**
 * Asks the workout-summary edge function for a short motivational summary.
 * The OpenRouter key stays inside the edge function.
 */
export async function summarizeWorkout(w: Workout): Promise<string> {
  const { data, error } = await supabase().functions.invoke<{
    summary?: string;
  }>("workout-summary", {
    body: {
      name: w.name,
      exercises: w.exercises.map((ex) => ({
        name: ex.name,
        sets: ex.sets.map((s) => ({ kg: s.kg, reps: s.reps })),
      })),
    },
  });
  if (error || !data?.summary) throw error ?? new Error("No summary");
  return data.summary;
}
