"use client";

import type { Role } from "./auth";
import { fetchWorkouts, PHOTO_BUCKET } from "./cloud";
import { supabase } from "./supabase";
import type { Workout } from "./workouts";

// The real rules live in the database (see the admin_role migration):
// these helpers only decide what to show. A non-admin calling them gets
// an error or nothing back.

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
export async function listUsers(): Promise<AdminUser[]> {
  const { data, error } = await supabase().rpc("admin_list_users");
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminUser[];
}

/** Sets a user's role (null = normal user). Admins only; keeps one admin. */
export async function setRole(userId: string, role: Role): Promise<void> {
  const { error } = await supabase().rpc("admin_set_role", {
    p_user_id: userId,
    p_role: role,
  });
  if (error) throw new Error(error.message);
}

/** A user's workouts, newest first. Admins and readers (others: own only). */
export async function userWorkouts(userId: string): Promise<Workout[]> {
  return (await fetchWorkouts(userId)).reverse();
}

/** The storage path of a progress photo, from its public link. */
function photoPath(url: string): string | null {
  const marker = `/object/public/${PHOTO_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}

/** Deletes a workout's progress photo and clears its link. Admins only. */
export async function deletePhoto(w: Workout): Promise<void> {
  const path = w.photoUrl && photoPath(w.photoUrl);
  if (path) {
    const { data, error } = await supabase()
      .storage.from(PHOTO_BUCKET)
      .remove([path]);
    if (error) throw new Error(error.message);
    // Storage reports success even when the rules hid the file.
    if (!data?.length) throw new Error("The photo couldn't be deleted.");
  }
  const { error } = await supabase().rpc("admin_remove_photo_link", {
    p_workout_id: w.id,
  });
  if (error) throw new Error(error.message);
}

/** Deletes a workout (with its exercises, sets and photo). Admins only. */
export async function deleteWorkout(w: Workout): Promise<void> {
  const path = w.photoUrl && photoPath(w.photoUrl);
  if (path) {
    const { error } = await supabase()
      .storage.from(PHOTO_BUCKET)
      .remove([path]);
    if (error) throw new Error(error.message);
  }
  const { data, error } = await supabase()
    .from("workouts")
    .delete()
    .eq("id", w.id)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("The workout couldn't be deleted.");
}
