// Workout types and pure logic, shared by the website (Next.js) and the
// mobile app (Expo). Nothing here touches storage, the network or a UI
// framework, so both apps get the same numbers from the same code.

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
  /**
   * "thinking" while the AI writes the summary, "failed" if it couldn't,
   * "locked" if the person doesn't have Premium.
   */
  summaryState?: "thinking" | "failed" | "locked";
  /** True until the workout is saved to the signed-in user's account. */
  pendingSync?: boolean;
};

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

/** A random UUID (v4), the id format the database expects. */
export function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const isUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** A new, empty workout named after today ("Monday workout"). */
export function newDraft(now = new Date()): Workout {
  const day = now.toLocaleDateString("en-GB", { weekday: "long" });
  return {
    id: newId(),
    name: `${day} workout`,
    startedAt: now.toISOString(),
    exercises: [],
  };
}

/** The draft as a finished workout: only ticked sets, no empty exercises. */
export function finishWorkout(draft: Workout, now = new Date()): Workout {
  const exercises = draft.exercises
    .map((ex) => ({ ...ex, sets: ex.sets.filter((s) => s.done) }))
    .filter((ex) => ex.sets.length > 0);
  return { ...draft, exercises, finishedAt: now.toISOString() };
}

export const doneSetCount = (w: Workout) =>
  w.exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.done).length, 0);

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

/** Every exercise name ever logged, most recently used first. */
export function exerciseNames(ws: Workout[]): string[] {
  const seen = new Set<string>();
  for (const w of sortedByDate(ws).reverse())
    for (const ex of w.exercises) seen.add(ex.name);
  return [...seen];
}

/** One point per session of an exercise: date, best 1RM and top set. */
export function exerciseHistory(ws: Workout[], name: string) {
  return sortedByDate(ws).flatMap((w) => {
    const ex = w.exercises.find((e) => e.name === name);
    if (!ex || ex.sets.length === 0) return [];
    return [
      {
        workoutId: w.id,
        date: w.startedAt,
        best1RM: best1RM(ex.sets),
        top: topSet(ex.sets)!,
        sets: ex.sets.length,
      },
    ];
  });
}

/* ---------- dates ---------- */

export function startOfWeek(d: Date): Date {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - day);
  return x;
}

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Monday to Sunday of the week containing `today`, with training marks. */
export function weekDays(ws: Workout[], today: Date) {
  const monday = startOfWeek(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return {
      date,
      label: date.toLocaleDateString("en-GB", { weekday: "narrow" }),
      trained: ws.some((w) => sameDay(new Date(w.startedAt), date)),
      isToday: sameDay(date, today),
    };
  });
}

/** This week's workout count, volume and new PRs. */
export function weekStats(ws: Workout[], today: Date) {
  const monday = startOfWeek(today);
  const thisWeek = ws.filter((w) => new Date(w.startedAt) >= monday);
  const prs = prWorkoutIds(ws);
  return {
    workouts: thisWeek.length,
    volume: thisWeek.reduce((t, w) => t + workoutVolume(w), 0),
    prs: thisWeek.reduce((n, w) => n + (prs.get(w.id)?.size ?? 0), 0),
  };
}

/* ---------- formatting ---------- */

export const fmtKg = (n: number) =>
  `${Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, "")}`;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** Minutes between start and finish, or null if not finished. */
export function durationMin(w: Workout): number | null {
  if (!w.finishedAt) return null;
  return Math.max(
    0,
    Math.round(
      (new Date(w.finishedAt).getTime() - new Date(w.startedAt).getTime()) /
        60000,
    ),
  );
}

/* ---------- sample data ---------- */

/** Twelve weeks of push / pull / legs workouts with steady progress. */
export function buildSampleWorkouts(now = new Date()): Workout[] {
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
  const today = new Date(now);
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
  return workouts;
}
