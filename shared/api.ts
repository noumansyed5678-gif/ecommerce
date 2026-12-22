// The Supabase data layer, shared by the website and the mobile app.
// Each app passes in its own Supabase client (they store the sign-in
// differently), and gets the same queries, shapes and error handling.
//
// The real rules live in the database (row level security and the
// functions in supabase/migrations): these calls never decide who may do
// what. A caller without permission gets an error or nothing back.

import type { SupabaseClient } from "@supabase/supabase-js";
import { newId, type Workout } from "./workouts";
import { PHOTO_BUCKET, photoPathFromUrl } from "./photos";

/** A signed-in user's role; `null` for a normal user. */
export type Role = "admin" | "reader" | null;

export const parseRole = (value: unknown): Role =>
  value === "admin" || value === "reader" ? value : null;

/** Admins and readers can see everyone's workouts. */
export const canViewAll = (role: Role | undefined) =>
  role === "admin" || role === "reader";

const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

/* ---------- roles ---------- */

export async function fetchRole(
  sb: SupabaseClient,
  userId: string,
): Promise<Role> {
  const { data, error } = await sb
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  fail(error);
  return parseRole(data?.role);
}

export type AdminUser = {
  user_id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  role: Role;
  workout_count: number;
  photo_count: number;
};

/** Every user with their role, workout and photo counts. Admins and readers. */
export async function listUsers(sb: SupabaseClient): Promise<AdminUser[]> {
  const { data, error } = await sb.rpc("admin_list_users");
  fail(error);
  return ((data ?? []) as AdminUser[]).map((u) => ({
    ...u,
    role: parseRole(u.role),
    workout_count: Number(u.workout_count),
    photo_count: Number(u.photo_count),
  }));
}

/** Sets a user's role (null = normal user). Admins only; keeps one admin. */
export async function setRole(
  sb: SupabaseClient,
  userId: string,
  role: Role,
): Promise<void> {
  const { error } = await sb.rpc("admin_set_role", {
    p_user_id: userId,
    p_role: role,
  });
  fail(error);
}

/* ---------- workouts ---------- */

type WorkoutRow = {
  id: string;
  name: string;
  started_at: string;
  finished_at: string | null;
  photo_url: string | null;
  summary: string | null;
  workout_exercises: {
    position: number;
    name: string;
    exercise_sets: {
      position: number;
      kg: number;
      reps: number;
      done: boolean;
    }[];
  }[];
};

const toWorkout = (r: WorkoutRow): Workout => ({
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
});

/**
 * One user's workouts, oldest first. Always pass the user: admins and
 * readers can read everyone's rows, so an unfiltered query would mix other
 * people's in.
 */
export async function fetchWorkouts(
  sb: SupabaseClient,
  userId: string,
): Promise<Workout[]> {
  const { data, error } = await sb
    .from("workouts")
    .select(
      "id, name, started_at, finished_at, photo_url, summary, workout_exercises(position, name, exercise_sets(position, kg, reps, done))",
    )
    .eq("user_id", userId)
    .order("started_at", { ascending: true })
    .returns<WorkoutRow[]>();
  fail(error);
  return (data ?? []).map(toWorkout);
}

/**
 * Saves finished workouts (with exercises and sets) to the signed-in
 * user's account, each one all or nothing. Workouts already saved are
 * skipped, so retries are safe. Sent in chunks to keep requests small.
 */
export async function saveWorkouts(
  sb: SupabaseClient,
  ws: Workout[],
  onChunkSaved?: (ids: string[]) => void,
): Promise<void> {
  for (let i = 0; i < ws.length; i += 25) {
    const chunk = ws.slice(i, i + 25);
    const { error } = await sb.rpc("save_workouts", {
      p_workouts: chunk.map((w) => ({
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
    fail(error);
    onChunkSaved?.(chunk.map((w) => w.id));
  }
}

/** Stores the AI summary with the saved workout. */
export async function saveSummary(
  sb: SupabaseClient,
  id: string,
  summary: string,
): Promise<void> {
  const { error } = await sb.from("workouts").update({ summary }).eq("id", id);
  fail(error);
}

/** Thrown when a feature needs Premium and the person doesn't have it. */
export class PremiumRequiredError extends Error {
  constructor() {
    super("This is part of Premium");
    this.name = "PremiumRequiredError";
  }
}

/**
 * Asks the workout-summary edge function for a short motivational summary.
 * Premium only: the function checks, and this throws PremiumRequiredError.
 * The OpenRouter key stays inside the edge function (a Supabase secret).
 */
export async function summarizeWorkout(
  sb: SupabaseClient,
  w: Workout,
): Promise<string> {
  const { data, error } = await sb.functions.invoke<{ summary?: string }>(
    "workout-summary",
    {
      body: {
        name: w.name,
        exercises: w.exercises.map((ex) => ({
          name: ex.name,
          sets: ex.sets.map((s) => ({ kg: s.kg, reps: s.reps })),
        })),
      },
    },
  );
  if ((error?.context as Response | undefined)?.status === 403) {
    throw new PremiumRequiredError();
  }
  if (error || !data?.summary) throw error ?? new Error("No summary");
  return data.summary;
}

/* ---------- photos ---------- */

/**
 * Uploads a progress photo into the user's own folder and returns its
 * public link. `body` is whatever the platform has: a File/Blob on the
 * web, an ArrayBuffer on phones.
 */
export async function uploadProgressPhoto(
  sb: SupabaseClient,
  userId: string,
  body: Blob | ArrayBuffer,
  contentType: string,
  ext: string,
): Promise<string> {
  const path = `${userId}/${newId()}.${ext}`;
  const bucket = sb.storage.from(PHOTO_BUCKET);
  const { error } = await bucket.upload(path, body, {
    contentType,
    upsert: false,
  });
  fail(error);
  return bucket.getPublicUrl(path).data.publicUrl;
}

/* ---------- admin actions ---------- */

/** Deletes a workout's progress photo and clears its link. Admins only. */
export async function deletePhoto(
  sb: SupabaseClient,
  w: Workout,
): Promise<void> {
  const path = w.photoUrl && photoPathFromUrl(w.photoUrl);
  if (path) {
    const { data, error } = await sb.storage.from(PHOTO_BUCKET).remove([path]);
    fail(error);
    // Storage reports success even when the rules hid the file.
    if (!data?.length) throw new Error("The photo couldn't be deleted.");
  }
  const { error } = await sb.rpc("admin_remove_photo_link", {
    p_workout_id: w.id,
  });
  fail(error);
}

/** Deletes a workout (with its exercises, sets and photo). Admins only. */
export async function deleteWorkout(
  sb: SupabaseClient,
  w: Workout,
): Promise<void> {
  const path = w.photoUrl && photoPathFromUrl(w.photoUrl);
  if (path) {
    const { error } = await sb.storage.from(PHOTO_BUCKET).remove([path]);
    fail(error);
  }
  const { data, error } = await sb
    .from("workouts")
    .delete()
    .eq("id", w.id)
    .select("id");
  fail(error);
  if (!data?.length) throw new Error("The workout couldn't be deleted.");
}
