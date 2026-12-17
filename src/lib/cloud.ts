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

async function userId(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Not signed in");
  return id;
}

/** Uploads a progress photo into the signed-in user's folder; returns its public link. */
export async function uploadProgressPhoto(file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const path = `${await userId()}/${crypto.randomUUID()}.${ext || "jpg"}`;
  const bucket = supabase().storage.from(PHOTO_BUCKET);
  const { error } = await bucket.upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return bucket.getPublicUrl(path).data.publicUrl;
}

/**
 * Saves finished workouts (with exercises and sets) to the signed-in
 * user's account, all or nothing. Workouts already saved are skipped.
 */
export async function saveWorkouts(ws: Workout[]): Promise<void> {
  if (ws.length === 0) return;
  const { error } = await supabase().rpc("save_workouts", {
    p_workouts: ws.map((w) => ({
      id: w.id,
      name: w.name,
      started_at: w.startedAt,
      finished_at: w.finishedAt ?? null,
      photo_url: w.photoUrl ?? null,
      summary: w.summary ?? null,
      exercises: w.exercises.map((ex) => ({
        name: ex.name,
        sets: ex.sets.map((s) => ({ kg: s.kg, reps: s.reps, done: s.done })),
      })),
    })),
  });
  if (error) throw new Error(error.message);
}

export type WorkoutRow = {
  id: string;
  name: string;
  started_at: string;
  finished_at: string | null;
  photo_url: string | null;
  summary: string | null;
  workout_exercises: {
    position: number;
    name: string;
    exercise_sets: { position: number; kg: number; reps: number; done: boolean }[];
  }[];
};

/**
 * One user's workouts, oldest first. Always pass the user: admins can read
 * everyone's rows, so an unfiltered query would mix other people's in.
 */
export async function fetchWorkouts(userId: string): Promise<Workout[]> {
  const { data, error } = await supabase()
    .from("workouts")
    .select(
      "id, name, started_at, finished_at, photo_url, summary, workout_exercises(position, name, exercise_sets(position, kg, reps, done))",
    )
    .eq("user_id", userId)
    .order("started_at", { ascending: true })
    .returns<WorkoutRow[]>();
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    startedAt: r.started_at,
    finishedAt: r.finished_at ?? undefined,
    photoUrl: r.photo_url ?? undefined,
    summary: r.summary ?? undefined,
    exercises: [...r.workout_exercises]
      .sort((a, b) => a.position - b.position)
      .map((ex) => ({
        name: ex.name,
        sets: [...ex.exercise_sets]
          .sort((a, b) => a.position - b.position)
          .map((s) => ({ kg: Number(s.kg), reps: s.reps, done: s.done })),
      })),
  }));
}

/** Stores the AI summary with the saved workout. */
export async function saveSummary(id: string, summary: string): Promise<void> {
  const { error } = await supabase()
    .from("workouts")
    .update({ summary })
    .eq("id", id);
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
