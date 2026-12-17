"use client";

import { useSyncExternalStore } from "react";
import {
  fetchWorkouts,
  saveSummary,
  saveWorkouts,
  summarizeWorkout,
} from "./cloud";

export type SetEntry = { kg: number; reps: number; done: boolean };
export type ExerciseEntry = { name: string; sets: SetEntry[] };
export type Workout = {
  id: string;
  name: string;
  startedAt: string;
  finishedAt?: string;
  exercises: ExerciseEntry[];
  /** Public link to an optional progress photo in Supabase Storage. */
  photoUrl?: string;
  /** Short AI summary written after the workout is finished. */
  summary?: string;
  /** "thinking" while the AI writes the summary; "failed" if it couldn't. */
  summaryState?: "thinking" | "failed";
  /** True until the workout is saved to the signed-in user's account. */
  pendingSync?: boolean;
};

const WORKOUTS_KEY = "gym-tracker.workouts";
const DRAFT_KEY = "gym-tracker.draft";
/** Which signed-in user the workouts saved on this device belong to. */
const OWNER_KEY = "gym-tracker.owner";
const CHANGE_EVENT = "gym-tracker:change";

export const COMMON_EXERCISES = [
  "Bench Press",
  "Back Squat",
  "Deadlift",
  "Overhead Press",
  "Barbell Row",
  "Pull-up",
  "Incline DB Press",
  "Romanian Deadlift",
  "Leg Press",
  "Dips",
  "Bicep Curl",
  "Tricep Pushdown",
  "Lat Pulldown",
  "Lateral Raise",
  "Calf Raise",
];

/* ---------- storage with a stable snapshot per key ---------- */

const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, fallback: T): T {
  const raw = window.localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: T = fallback;
  if (raw) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, value: unknown) {
  if (value === null) window.localStorage.removeItem(key);
  else window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const EMPTY: Workout[] = [];

/** Saved workouts, oldest first. `null` until the browser has loaded them. */
export function useWorkouts(): Workout[] | null {
  return useSyncExternalStore(
    subscribe,
    () => read<Workout[]>(WORKOUTS_KEY, EMPTY),
    () => null,
  );
}

/** The workout being logged right now, if any. `undefined` until loaded. */
export function useDraft(): Workout | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => read<Workout | null>(DRAFT_KEY, null),
    () => undefined,
  );
}

export function saveDraft(draft: Workout | null) {
  write(DRAFT_KEY, draft);
}

/** Saves the draft as a finished workout and returns it. */
function finishDraft(draft: Workout): Workout {
  const exercises = draft.exercises
    .map((ex) => ({ ...ex, sets: ex.sets.filter((s) => s.done) }))
    .filter((ex) => ex.sets.length > 0);
  const finished: Workout = {
    ...draft,
    exercises,
    finishedAt: new Date().toISOString(),
    pendingSync: true,
    summaryState: "thinking",
  };
  const all = read<Workout[]>(WORKOUTS_KEY, EMPTY);
  write(WORKOUTS_KEY, [...all, finished]);
  write(DRAFT_KEY, null);
  return finished;
}

/** Changes fields of a saved workout. */
export function updateWorkout(id: string, patch: Partial<Workout>) {
  const all = read<Workout[]>(WORKOUTS_KEY, EMPTY);
  write(
    WORKOUTS_KEY,
    all.map((w) => (w.id === id ? { ...w, ...patch } : w)),
  );
}

export function newId() {
  return crypto.randomUUID();
}

const isUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/* ---------- syncing with the signed-in account ---------- */

/** Uploads workouts not yet saved to the account. Failures are retried later. */
async function pushPending() {
  const pending = read<Workout[]>(WORKOUTS_KEY, EMPTY).filter(
    (w) => w.pendingSync,
  );
  if (pending.length === 0) return;
  // Save in chunks so a large first upload stays well under request limits.
  for (let i = 0; i < pending.length; i += 25) {
    const chunk = pending.slice(i, i + 25);
    await saveWorkouts(chunk);
    const done = new Set(chunk.map((w) => w.id));
    write(
      WORKOUTS_KEY,
      read<Workout[]>(WORKOUTS_KEY, EMPTY).map((w) =>
        done.has(w.id) ? { ...w, pendingSync: undefined } : w,
      ),
    );
  }
}

/**
 * Called when someone signs in: saves any workouts logged on this device
 * before (or while offline) to their account, then loads every workout in
 * their account.
 */
export async function syncWorkouts(userId: string) {
  const owner = window.localStorage.getItem(OWNER_KEY);
  let local = read<Workout[]>(WORKOUTS_KEY, EMPTY);
  if (owner === null) {
    // Workouts from before sign-in existed: bring them into this account.
    local = local.map((w) => ({
      ...w,
      id: isUuid(w.id) ? w.id : newId(),
      pendingSync: true,
    }));
  } else if (owner !== userId) {
    // Another person's data on this device: never mix it in.
    local = [];
    write(DRAFT_KEY, null);
  }
  window.localStorage.setItem(OWNER_KEY, userId);
  write(WORKOUTS_KEY, local);

  try {
    await pushPending();
  } catch (e) {
    console.warn("Could not save workouts to your account yet:", e);
  }
  try {
    const remote = await fetchWorkouts(userId);
    const ids = new Set(remote.map((w) => w.id));
    const stillPending = read<Workout[]>(WORKOUTS_KEY, EMPTY).filter(
      (w) => w.pendingSync && !ids.has(w.id),
    );
    // Keep a "thinking" state for summaries still being written.
    const thinking = new Set(
      read<Workout[]>(WORKOUTS_KEY, EMPTY)
        .filter((w) => w.summaryState === "thinking")
        .map((w) => w.id),
    );
    write(WORKOUTS_KEY, [
      ...remote.map((w) =>
        thinking.has(w.id) && !w.summary
          ? { ...w, summaryState: "thinking" as const }
          : w,
      ),
      ...stillPending,
    ]);
  } catch (e) {
    console.warn("Could not load workouts from your account:", e);
  }
}

/** Drops a workout from this device's copy (after an admin deletes it). */
export function forgetWorkout(id: string) {
  write(
    WORKOUTS_KEY,
    read<Workout[]>(WORKOUTS_KEY, EMPTY).filter((w) => w.id !== id),
  );
}

/** Forgets this device's copy of the signed-in person's data (on sign-out). */
export function clearLocalData() {
  window.localStorage.removeItem(OWNER_KEY);
  write(WORKOUTS_KEY, null);
  write(DRAFT_KEY, null);
}

/**
 * Finishes the draft: saves it on this device right away, then to the
 * account, then asks the AI for a summary shown below the entry on Home.
 */
export function finishAndSave(draft: Workout): Workout {
  const finished = finishDraft(draft);
  pushPending().catch((e) =>
    console.warn("Could not save workout to your account yet:", e),
  );
  summarizeWorkout(finished)
    .then(async (summary) => {
      updateWorkout(finished.id, { summary, summaryState: undefined });
      // Wait for the workout itself to be saved before storing its summary.
      await pushPending().catch(() => {});
      await saveSummary(finished.id, summary);
    })
    .catch(() => {
      const w = read<Workout[]>(WORKOUTS_KEY, EMPTY).find(
        (x) => x.id === finished.id,
      );
      if (!w?.summary) updateWorkout(finished.id, { summaryState: "failed" });
    });
  return finished;
}

export function newDraft(): Workout {
  const day = new Date().toLocaleDateString("en-GB", { weekday: "long" });
  return {
    id: newId(),
    name: `${day} workout`,
    startedAt: new Date().toISOString(),
    exercises: [],
  };
}

/* ---------- maths ---------- */

export const sortedByDate = (ws: Workout[]) =>
  [...ws].sort((a, b) => a.startedAt.localeCompare(b.startedAt));

export const setVolume = (s: SetEntry) => s.kg * s.reps;

export const workoutVolume = (w: Workout) =>
  w.exercises.reduce(
    (sum, ex) => sum + ex.sets.reduce((t, s) => t + setVolume(s), 0),
    0,
  );

export const workoutSetCount = (w: Workout) =>
  w.exercises.reduce((n, ex) => n + ex.sets.length, 0);

/** Epley estimate of a one-rep max. */
export const estimate1RM = (s: SetEntry) =>
  s.reps <= 1 ? s.kg : s.kg * (1 + s.reps / 30);

export function topSet(sets: SetEntry[]): SetEntry | null {
  let best: SetEntry | null = null;
  for (const s of sets) {
    if (!best || s.kg > best.kg || (s.kg === best.kg && s.reps > best.reps))
      best = s;
  }
  return best;
}

export const best1RM = (sets: SetEntry[]) =>
  sets.reduce((m, s) => Math.max(m, estimate1RM(s)), 0);

/** Ids of workouts where at least one exercise beat its earlier best 1RM. */
export function prWorkoutIds(ws: Workout[]): Map<string, Set<string>> {
  const best = new Map<string, number>();
  const prs = new Map<string, Set<string>>();
  for (const w of sortedByDate(ws)) {
    for (const ex of w.exercises) {
      const e = best1RM(ex.sets);
      const prev = best.get(ex.name);
      if (prev !== undefined && e > prev + 0.001) {
        if (!prs.has(w.id)) prs.set(w.id, new Set());
        prs.get(w.id)!.add(ex.name);
      }
      if (prev === undefined || e > prev) best.set(ex.name, e);
    }
  }
  return prs;
}

/** The sets of an exercise the last time it was logged. */
export function lastSetsFor(ws: Workout[], name: string): SetEntry[] | null {
  const sorted = sortedByDate(ws);
  for (let i = sorted.length - 1; i >= 0; i--) {
    const ex = sorted[i].exercises.find((e) => e.name === name);
    if (ex) return ex.sets;
  }
  return null;
}

export const fmtKg = (n: number) =>
  `${Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, "")}`;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/* ---------- sample data ---------- */

export function loadSampleData() {
  const plans: { name: string; lifts: [string, number, number][] }[] = [
    {
      name: "Push Day",
      lifts: [
        ["Bench Press", 45, 2.5],
        ["Overhead Press", 30, 1.25],
        ["Incline DB Press", 16, 0.5],
        ["Dips", 0, 0],
      ],
    },
    {
      name: "Pull Day",
      lifts: [
        ["Deadlift", 80, 5],
        ["Pull-up", 0, 0],
        ["Barbell Row", 45, 2.5],
        ["Bicep Curl", 10, 0.5],
      ],
    },
    {
      name: "Leg Day",
      lifts: [
        ["Back Squat", 60, 2.5],
        ["Romanian Deadlift", 50, 2.5],
        ["Leg Press", 100, 5],
        ["Calf Raise", 40, 2.5],
      ],
    },
  ];
  const workouts: Workout[] = [];
  const today = new Date();
  today.setHours(18, 0, 0, 0);
  const weeks = 12;
  for (let wk = 0; wk < weeks; wk++) {
    plans.forEach((plan, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (weeks - wk) * 7 + i * 2 + 1);
      if (d > today) return;
      const end = new Date(d.getTime() + (50 + i * 5) * 60000);
      workouts.push({
        id: newId(),
        name: plan.name,
        startedAt: d.toISOString(),
        finishedAt: end.toISOString(),
        exercises: plan.lifts.map(([name, start, step]) => {
          const kg = start + Math.floor(wk / 2) * step * 2;
          return {
            name,
            sets: [
              { kg, reps: 8, done: true },
              { kg: kg + step * 2, reps: 6, done: true },
              { kg: kg + step * 2, reps: wk % 2 ? 6 : 5, done: true },
            ],
          };
        }),
      });
    });
  }
  write(WORKOUTS_KEY, [
    ...read<Workout[]>(WORKOUTS_KEY, EMPTY),
    ...workouts.map((w) => ({ ...w, pendingSync: true })),
  ]);
  pushPending().catch((e) =>
    console.warn("Could not save sample workouts to your account:", e),
  );
}
