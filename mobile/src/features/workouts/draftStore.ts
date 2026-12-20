// Makes localStorage exist on phones (expo-sqlite), before the store reads it.
import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { lastSetsFor, newDraft, type SetEntry, type Workout } from '@shared/workouts';

/**
 * The workout being logged right now. It lives on the device (and
 * survives closing the app) until it's finished and saved to the account.
 * All edits go through these actions, so screens never mutate it directly.
 */
type DraftState = {
  draft: Workout | null;
  start: () => void;
  rename: (name: string) => void;
  addExercise: (name: string, history: Workout[]) => void;
  removeExercise: (index: number) => void;
  addSet: (exercise: number) => void;
  updateSet: (exercise: number, set: number, patch: Partial<SetEntry>) => void;
  removeSet: (exercise: number, set: number) => void;
  setPhoto: (url: string | undefined) => void;
  reset: () => void;
};

const edit = (
  get: () => DraftState,
  set: (s: Partial<DraftState>) => void,
  change: (d: Workout) => Workout,
) => {
  const d = get().draft;
  if (d) set({ draft: change(d) });
};

export const useDraftStore = create<DraftState>()(
  persist(
    (set, get) => ({
      draft: null,
      start: () => {
        if (!get().draft) set({ draft: newDraft() });
      },
      rename: (name) => edit(get, set, (d) => ({ ...d, name })),
      addExercise: (name, history) =>
        edit(get, set, (d) => {
          // Start from last time's sets so the numbers are already filled in.
          const last = lastSetsFor(history, name);
          const sets: SetEntry[] = last
            ? last.map((s) => ({ kg: s.kg, reps: s.reps, done: false }))
            : [{ kg: 0, reps: 8, done: false }];
          return { ...d, exercises: [...d.exercises, { name, sets }] };
        }),
      removeExercise: (i) =>
        edit(get, set, (d) => ({ ...d, exercises: d.exercises.filter((_, j) => j !== i) })),
      addSet: (i) =>
        edit(get, set, (d) => ({
          ...d,
          exercises: d.exercises.map((ex, j) => {
            if (j !== i) return ex;
            const prev = ex.sets.at(-1) ?? { kg: 0, reps: 8 };
            return { ...ex, sets: [...ex.sets, { kg: prev.kg, reps: prev.reps, done: false }] };
          }),
        })),
      updateSet: (i, k, patch) =>
        edit(get, set, (d) => ({
          ...d,
          exercises: d.exercises.map((ex, j) =>
            j !== i ? ex : { ...ex, sets: ex.sets.map((s, n) => (n === k ? { ...s, ...patch } : s)) },
          ),
        })),
      removeSet: (i, k) =>
        edit(get, set, (d) => ({
          ...d,
          exercises: d.exercises.map((ex, j) =>
            j !== i ? ex : { ...ex, sets: ex.sets.filter((_, n) => n !== k) },
          ),
        })),
      setPhoto: (url) => edit(get, set, (d) => ({ ...d, photoUrl: url })),
      reset: () => set({ draft: null }),
    }),
    {
      name: 'gym-tracker.draft',
      // expo-sqlite's localStorage (installed in lib/supabase) on phones,
      // the browser's on the web.
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ draft: s.draft }),
    },
  ),
);
