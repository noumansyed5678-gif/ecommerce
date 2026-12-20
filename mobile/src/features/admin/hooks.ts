import { useMutation, useQuery } from '@tanstack/react-query';
import {
  deletePhoto,
  deleteWorkout,
  fetchWorkouts,
  listUsers,
  setRole,
  type Role,
} from '@shared/api';
import type { Workout } from '@shared/workouts';
import { keys, queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

// Admin and reader data. The database decides who may do what: a reader
// calling a delete gets an error, whatever the screen shows.

export function useUsers() {
  return useQuery({ queryKey: keys.users(), queryFn: () => listUsers(supabase) });
}

/** One user's workouts, newest first. */
export function useUserWorkouts(userId: string) {
  return useQuery({
    queryKey: keys.workouts(userId),
    // Same cache entry (oldest first) as that person's own Home screen;
    // only this view sorts it newest first.
    queryFn: () => fetchWorkouts(supabase, userId),
    select: (ws) => [...ws].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  });
}

export function useSetRole() {
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: Role }) =>
      setRole(supabase, userId, role),
    onSuccess: (_, { userId }) => {
      void queryClient.invalidateQueries({ queryKey: keys.users() });
      void queryClient.invalidateQueries({ queryKey: keys.role(userId) });
    },
  });
}

/** Deletes a workout, or just its photo, then refreshes the lists. */
export function useDeleteFromWorkout() {
  return useMutation({
    mutationFn: ({ workout, what }: { userId: string; workout: Workout; what: 'photo' | 'workout' }) =>
      what === 'photo' ? deletePhoto(supabase, workout) : deleteWorkout(supabase, workout),
    onSuccess: (_, { userId }) => {
      void queryClient.invalidateQueries({ queryKey: keys.workouts(userId) });
      void queryClient.invalidateQueries({ queryKey: keys.users() });
    },
  });
}
