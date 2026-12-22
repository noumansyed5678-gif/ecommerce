"use client";

// The website's side of the shared admin calls (shared/api.ts). The real
// rules live in the database; these only fetch and request changes.

import * as api from "@shared/api";
import type { Role } from "@shared/api";
import { fetchAllPayments } from "@shared/payments";
import type { Workout } from "@shared/workouts";
import { supabase } from "./supabase";

export type { AdminUser } from "@shared/api";

export const listUsers = () => api.listUsers(supabase());

export const setRole = (userId: string, role: Role) =>
  api.setRole(supabase(), userId, role);

/** A page of everyone's payments. Admins only. */
export const listPayments = (before?: string) =>
  fetchAllPayments(supabase(), before);

/** A user's workouts, newest first. Admins and readers (others: own only). */
export const userWorkouts = async (userId: string) =>
  (await api.fetchWorkouts(supabase(), userId)).reverse();

export const deletePhoto = (w: Workout) => api.deletePhoto(supabase(), w);

export const deleteWorkout = (w: Workout) => api.deleteWorkout(supabase(), w);
