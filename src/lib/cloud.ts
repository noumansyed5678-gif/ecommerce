"use client";

// The website's side of the shared data layer (shared/api.ts): the same
// calls, bound to the browser's Supabase client.

import * as api from "@shared/api";
import { photoExtension } from "@shared/photos";
import type { Workout } from "@shared/workouts";
import { supabase } from "./supabase";

export { MAX_PHOTO_BYTES, PHOTO_BUCKET, photoProblem } from "@shared/photos";

async function userId(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Not signed in");
  return id;
}

/** Uploads a progress photo into the signed-in user's folder; returns its public link. */
export async function uploadProgressPhoto(file: File): Promise<string> {
  return api.uploadProgressPhoto(
    supabase(),
    await userId(),
    file,
    file.type,
    photoExtension(file),
  );
}

export const saveWorkouts = (
  ws: Workout[],
  onChunkSaved?: (ids: string[]) => void,
) => api.saveWorkouts(supabase(), ws, onChunkSaved);

export const fetchWorkouts = (id: string) => api.fetchWorkouts(supabase(), id);

export const saveSummary = (id: string, summary: string) =>
  api.saveSummary(supabase(), id, summary);

export const summarizeWorkout = (w: Workout) =>
  api.summarizeWorkout(supabase(), w);
