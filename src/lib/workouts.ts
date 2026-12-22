"use client";

import { useSyncExternalStore } from "react";
import {
  buildSampleWorkouts,
  finishWorkout,
  isUuid,
  newId,
  type Workout,
} from "@shared/workouts";
import { PremiumRequiredError } from "@shared/api";
import {
  fetchWorkouts,
  saveSummary,
  saveWorkouts,
  summarizeWorkout,
} from "./cloud";

export * from "@shared/workouts";

const WORKOUTS_KEY = "gym-tracker.workouts";
const DRAFT_KEY = "gym-tracker.draft";
/** Which signed-in user the workouts saved on this device belong to. */
const OWNER_KEY = "gym-tracker.owner";
const CHANGE_EVENT = "gym-tracker:change";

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
  const finished: Workout = {
    ...finishWorkout(draft),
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
    .catch((e) => {
      const w = read<Workout[]>(WORKOUTS_KEY, EMPTY).find(
        (x) => x.id === finished.id,
      );
      if (!w?.summary) {
        updateWorkout(finished.id, {
          summaryState: e instanceof PremiumRequiredError ? "locked" : "failed",
        });
      }
    });
  return finished;
}

/* ---------- sample data ---------- */

/** Adds twelve weeks of sample workouts and saves them to the account. */
export function loadSampleData() {
  const workouts = buildSampleWorkouts();
  write(WORKOUTS_KEY, [
    ...read<Workout[]>(WORKOUTS_KEY, EMPTY),
    ...workouts.map((w) => ({ ...w, pendingSync: true })),
  ]);
  pushPending().catch((e) =>
    console.warn("Could not save sample workouts to your account:", e),
  );
}
