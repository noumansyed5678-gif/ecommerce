"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BackIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  PlusIcon,
} from "@/components/icons";
import {
  COMMON_EXERCISES,
  finishDraft,
  fmtKg,
  lastSetsFor,
  newDraft,
  saveDraft,
  setVolume,
  updateWorkout,
  useDraft,
  useWorkouts,
  type SetEntry,
  type Workout,
} from "@/lib/workouts";
import {
  photoProblem,
  saveWorkoutRow,
  summarizeWorkout,
  uploadProgressPhoto,
} from "@/lib/cloud";

function useElapsed(startIso: string | undefined) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  if (!startIso || !now) return "0:00";
  const secs = Math.max(
    0,
    Math.floor((now - new Date(startIso).getTime()) / 1000),
  );
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = String(secs % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export default function LogView() {
  const router = useRouter();
  const stored = useDraft();
  const workouts = useWorkouts();
  const [picking, setPicking] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const leaving = useRef(false);

  // Start a new workout the first time this page opens without one.
  useEffect(() => {
    if (stored === null && !leaving.current) saveDraft(newDraft());
  }, [stored]);

  const elapsed = useElapsed(stored?.startedAt);

  if (!stored || workouts === null)
    return <main className="flex-1" aria-busy="true" />;

  const draft = stored;
  const update = (fn: (w: Workout) => Workout) => saveDraft(fn(draft));
  const updateSet = (ei: number, si: number, patch: Partial<SetEntry>) =>
    update((w) => ({
      ...w,
      exercises: w.exercises.map((ex, i) =>
        i !== ei
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)),
            },
      ),
    }));

  const allSets = draft.exercises.flatMap((e) => e.sets);
  const doneSets = allSets.filter((s) => s.done);
  const volume = doneSets.reduce((t, s) => t + setVolume(s), 0);
  const pct = allSets.length
    ? Math.round((doneSets.length / allSets.length) * 100)
    : 0;

  const addExercise = (name: string) => {
    const last = lastSetsFor(workouts, name);
    const sets: SetEntry[] = last
      ? last.map((s) => ({ kg: s.kg, reps: s.reps, done: false }))
      : [{ kg: 0, reps: 8, done: false }];
    update((w) => ({ ...w, exercises: [...w.exercises, { name, sets }] }));
    setPicking(false);
  };

  const finish = () => {
    leaving.current = true;
    const finished = finishDraft(draft);
    // Also keep a row in Supabase. The workout is already saved locally,
    // so a failed upload never loses it.
    saveWorkoutRow(finished).catch((e) =>
      console.warn("Could not save workout to Supabase:", e),
    );
    // Ask the AI for a summary; Home shows it below the entry when ready.
    updateWorkout(finished.id, { summaryState: "thinking" });
    summarizeWorkout(finished)
      .then((summary) =>
        updateWorkout(finished.id, { summary, summaryState: undefined }),
      )
      .catch(() => updateWorkout(finished.id, { summaryState: "failed" }));
    router.push("/");
  };

  const discard = () => {
    if (
      window.confirm("Discard this workout? Nothing from it will be saved.")
    ) {
      leaving.current = true;
      saveDraft(null);
      router.push("/");
    }
  };

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
      <header className="flex items-center justify-between">
        <Link
          href="/"
          aria-label="Back to home"
          className="flex size-11 items-center justify-center rounded-full border border-line bg-card hover:border-line-strong"
        >
          <BackIcon />
        </Link>
        <div className="flex items-center gap-2 font-display text-lg font-semibold tabular-nums">
          <ClockIcon className="size-[18px] text-muted" />
          <span aria-label={`Elapsed time ${elapsed}`}>{elapsed}</span>
        </div>
        <button
          type="button"
          onClick={finish}
          disabled={doneSets.length === 0 || photoBusy}
          className="h-11 rounded-full bg-accent px-[18px] text-[15px] font-semibold text-ink hover:brightness-95 disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
        >
          Finish
        </button>
      </header>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="workout-name" className="sr-only">
          Workout name
        </label>
        <input
          id="workout-name"
          value={draft.name}
          onChange={(e) => update((w) => ({ ...w, name: e.target.value }))}
          className="-mx-1 rounded-lg bg-transparent px-1 font-display text-[30px] font-bold tracking-tight outline-none focus:bg-card"
        />
        <span className="text-sm text-muted" aria-live="polite">
          {doneSets.length} of {allSets.length} sets done ·{" "}
          {volume.toLocaleString("en-GB")} kg lifted
        </span>
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label="Sets done"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {draft.exercises.length === 0 && !picking && (
        <p className="rounded-2xl border border-dashed border-line-strong p-4 text-sm text-muted">
          Add your first exercise to start logging sets.
        </p>
      )}

      {draft.exercises.map((ex, ei) => {
        const prev = lastSetsFor(workouts, ex.name);
        return (
          <section
            key={`${ex.name}-${ei}`}
            aria-label={ex.name}
            className="flex flex-col gap-2.5 rounded-[20px] border border-line bg-card p-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold">{ex.name}</h2>
              <button
                type="button"
                aria-label={`Remove ${ex.name}`}
                onClick={() =>
                  update((w) => ({
                    ...w,
                    exercises: w.exercises.filter((_, i) => i !== ei),
                  }))
                }
                className="flex size-11 items-center justify-center rounded-full text-muted hover:bg-line hover:text-fg"
              >
                <CloseIcon />
              </button>
            </div>
            <div
              aria-hidden="true"
              className="grid grid-cols-[28px_minmax(0,1fr)_62px_62px_44px] gap-2 text-xs tracking-wide text-muted uppercase"
            >
              <span className="text-center">Set</span>
              <span>Previous</span>
              <span className="text-center">kg</span>
              <span className="text-center">Reps</span>
              <span />
            </div>
            {ex.sets.map((s, si) => {
              const p = prev?.[si];
              const label = `${ex.name} set ${si + 1}`;
              return (
                <div
                  key={si}
                  className={`grid grid-cols-[28px_minmax(0,1fr)_62px_62px_44px] items-center gap-2 rounded-xl ${
                    s.done ? "bg-accent/8" : ""
                  }`}
                >
                  <span className="text-center font-display text-[15px] font-semibold">
                    {si + 1}
                  </span>
                  <span className="text-[13px] text-muted">
                    {p ? `${fmtKg(p.kg)} × ${p.reps}` : "—"}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.5}
                    aria-label={`${label} weight in kg`}
                    value={s.kg === 0 && !s.done ? "" : s.kg}
                    placeholder="0"
                    onChange={(e) =>
                      updateSet(ei, si, { kg: Number(e.target.value) || 0 })
                    }
                    className="h-11 w-full rounded-[10px] border border-line bg-ink text-center text-base font-semibold outline-none focus:border-accent"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    aria-label={`${label} reps`}
                    value={s.reps || ""}
                    placeholder="0"
                    onChange={(e) =>
                      updateSet(ei, si, { reps: Number(e.target.value) || 0 })
                    }
                    className="h-11 w-full rounded-[10px] border border-line bg-ink text-center text-base font-semibold outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    aria-label={`Mark ${label} done`}
                    aria-pressed={s.done}
                    onClick={() => updateSet(ei, si, { done: !s.done })}
                    className={`flex size-11 items-center justify-center rounded-xl border ${
                      s.done
                        ? "border-accent bg-accent text-ink"
                        : "border-line bg-ink text-muted hover:text-fg"
                    }`}
                  >
                    <CheckIcon />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                update((w) => ({
                  ...w,
                  exercises: w.exercises.map((e, i) => {
                    if (i !== ei) return e;
                    const last = e.sets[e.sets.length - 1];
                    return {
                      ...e,
                      sets: [
                        ...e.sets,
                        {
                          kg: last?.kg ?? 0,
                          reps: last?.reps ?? 8,
                          done: false,
                        },
                      ],
                    };
                  }),
                }))
              }
              className="h-11 rounded-xl border border-dashed border-line-strong text-sm font-medium hover:bg-line/40"
            >
              + Add set
            </button>
          </section>
        );
      })}

      {picking ? (
        <ExercisePicker
          known={workouts.flatMap((w) => w.exercises.map((e) => e.name))}
          onPick={addExercise}
          onCancel={() => setPicking(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex h-14 items-center justify-center gap-2.5 rounded-2xl border border-line bg-card text-base font-semibold hover:border-line-strong"
        >
          <PlusIcon />
          Add exercise
        </button>
      )}

      <PhotoField
        photoUrl={draft.photoUrl}
        onBusy={setPhotoBusy}
        onChange={(photoUrl) => update((w) => ({ ...w, photoUrl }))}
      />

      <button
        type="button"
        onClick={discard}
        className="mx-auto h-11 px-4 text-sm text-muted underline-offset-4 hover:text-fg hover:underline"
      >
        Discard workout
      </button>
    </main>
  );
}

function ExercisePicker({
  known,
  onPick,
  onCancel,
}: {
  known: string[];
  onPick: (name: string) => void;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState("");
  const names = Array.from(new Set([...known, ...COMMON_EXERCISES])).sort();
  const q = query.trim().toLowerCase();
  const matches = names.filter((n) => n.toLowerCase().includes(q));
  const exact = names.some((n) => n.toLowerCase() === q);

  return (
    <section
      aria-label="Add exercise"
      className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
    >
      <div className="flex items-center gap-2">
        <label htmlFor="exercise-search" className="sr-only">
          Search or name an exercise
        </label>
        <input
          id="exercise-search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks the first match, or adds a new exercise if none.
            if (e.key === "Enter" && q)
              onPick(matches.length ? matches[0] : query.trim());
            if (e.key === "Escape") onCancel();
          }}
          placeholder="Search or type a new exercise"
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-ink px-3.5 text-base outline-none placeholder:text-muted focus:border-accent"
        />
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel adding exercise"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line hover:text-fg"
        >
          <CloseIcon />
        </button>
      </div>
      <ul className="flex max-h-72 flex-col overflow-y-auto">
        {matches.map((n) => (
          <li key={n}>
            <button
              type="button"
              onClick={() => onPick(n)}
              className="flex min-h-11 w-full items-center rounded-lg px-2 text-left text-[15px] hover:bg-line"
            >
              {n}
            </button>
          </li>
        ))}
        {q && !exact && (
          <li>
            <button
              type="button"
              onClick={() => onPick(query.trim())}
              className="flex min-h-11 w-full items-center rounded-lg px-2 text-left text-[15px] text-accent hover:bg-line"
            >
              Add new exercise “{query.trim()}”
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

function PhotoField({
  photoUrl,
  onChange,
  onBusy,
}: {
  photoUrl?: string;
  onChange: (url: string | undefined) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    onBusy(true);
    try {
      onChange(await uploadProgressPhoto(file));
    } catch {
      setError(
        "Sorry, the photo didn't upload. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
      onBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="photo-h"
      className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="photo-h" className="text-[17px] font-semibold">
          Progress photo
        </h2>
        <span className="text-xs text-muted">Optional · images up to 5 MB</span>
      </div>

      {photoUrl && (
        <div className="relative overflow-hidden rounded-2xl">
          {/* Public Supabase Storage link. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt="Progress photo for this workout"
            className="max-h-80 w-full object-cover"
          />
          <button
            type="button"
            onClick={() => onChange(undefined)}
            aria-label="Remove photo from this workout"
            className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-ink/80 text-fg hover:bg-ink"
          >
            <CloseIcon />
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        id="progress-photo"
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(e) => pick(e.target.files?.[0])}
        className="peer sr-only"
      />
      <label
        htmlFor="progress-photo"
        aria-disabled={busy}
        className={`flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-medium hover:bg-line/40 peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${
          busy ? "pointer-events-none opacity-60" : ""
        }`}
      >
        {busy ? (
          <>
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-muted border-t-accent"
            />
            Uploading photo…
          </>
        ) : photoUrl ? (
          "Change photo"
        ) : (
          <>
            <PlusIcon className="size-4" />
            Add a photo
          </>
        )}
      </label>
      <p aria-live="polite" className="sr-only">
        {busy ? "Uploading photo" : ""}
      </p>
      {error && (
        <p role="alert" className="text-sm text-[#ff8a7a]">
          {error}
        </p>
      )}
    </section>
  );
}
