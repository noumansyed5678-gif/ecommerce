"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CheckIcon, PlusIcon, UserIcon } from "@/components/icons";
import {
  fmtDate,
  loadSampleData,
  prWorkoutIds,
  sortedByDate,
  updateWorkout,
  useDraft,
  useWorkouts,
  workoutSetCount,
  workoutVolume,
  type Workout,
} from "@/lib/workouts";

function startOfWeek(d: Date) {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); // Monday
  return s;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

function minutes(w: Workout) {
  if (!w.finishedAt) return null;
  const m = Math.round(
    (new Date(w.finishedAt).getTime() - new Date(w.startedAt).getTime()) /
      60000,
  );
  return `${m} min`;
}

export default function HomeView() {
  const workouts = useWorkouts();
  const draft = useDraft();

  // A summary still "thinking" a minute after the workout ended was cut
  // off (for example by a page reload): show it as failed instead.
  useEffect(() => {
    for (const w of workouts ?? []) {
      if (
        w.summaryState === "thinking" &&
        w.finishedAt &&
        Date.now() - new Date(w.finishedAt).getTime() > 60_000
      ) {
        updateWorkout(w.id, { summaryState: "failed" });
      }
    }
  }, [workouts]);

  if (workouts === null) return <main className="flex-1" aria-busy="true" />;

  // Only reached in the browser, once saved workouts have loaded.
  const today = new Date();

  const monday = startOfWeek(today);
  const thisWeek = workouts.filter((w) => new Date(w.startedAt) >= monday);
  const prs = prWorkoutIds(workouts);
  const prCount = thisWeek.reduce((n, w) => n + (prs.get(w.id)?.size ?? 0), 0);
  const volume = thisWeek.reduce((t, w) => t + workoutVolume(w), 0);
  const recent = sortedByDate(workouts).reverse().slice(0, 5);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      date: d,
      label: d.toLocaleDateString("en-GB", { weekday: "narrow" }),
      trained: workouts.some((w) => sameDay(new Date(w.startedAt), d)),
      isToday: sameDay(d, today),
    };
  });

  return (
    <main className="flex flex-1 flex-col gap-6 px-5 pt-7 pb-6">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">
            {today.toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </span>
          <h1 className="font-display text-[30px] font-bold tracking-tight">
            Your workouts
          </h1>
        </div>
        <Link
          href="/account"
          aria-label="Account"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-card hover:border-line-strong"
        >
          <UserIcon />
        </Link>
      </header>

      <section
        aria-labelledby="week-h"
        className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-card p-4"
      >
        <div className="flex items-baseline justify-between">
          <h2 id="week-h" className="text-[15px] font-semibold">
            This week
          </h2>
          <span className="text-[13px] text-muted">
            {thisWeek.length} {thisWeek.length === 1 ? "workout" : "workouts"}
          </span>
        </div>
        <ol className="grid grid-cols-7 gap-1.5">
          {days.map((d) => (
            <li
              key={d.date.toISOString()}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="text-xs text-muted" aria-hidden="true">
                {d.label}
              </span>
              <span className="sr-only">
                {d.date.toLocaleDateString("en-GB", { weekday: "long" })}:{" "}
                {d.trained ? "trained" : "no workout"}
              </span>
              {d.trained ? (
                <span className="flex size-[34px] items-center justify-center rounded-full bg-accent text-ink">
                  <CheckIcon className="size-4" />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className={`flex size-[34px] items-center justify-center rounded-full border text-[13px] text-muted ${
                    d.isToday ? "border-accent" : "border-line"
                  }`}
                >
                  {d.date.getDate()}
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-label="This week's stats"
        className="grid grid-cols-3 gap-2.5"
      >
        <Stat label="Workouts" value={String(thisWeek.length)} />
        <Stat label="Volume" value={(volume / 1000).toFixed(1)} unit=" t" />
        <Stat label="New PRs" value={String(prCount)} accent />
      </section>

      <Link
        href="/log"
        className="flex h-14 items-center justify-center gap-2.5 rounded-2xl bg-accent text-base font-semibold text-ink hover:brightness-95"
      >
        <PlusIcon />
        {draft ? "Continue workout" : "Start workout"}
      </Link>

      <section aria-labelledby="recent-h" className="flex flex-col gap-3">
        <h2 id="recent-h" className="text-[17px] font-semibold">
          Recent
        </h2>
        {recent.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong p-4">
            <p className="text-sm text-muted">
              No workouts yet. Start one above, or load some sample workouts to
              see how the app looks with history.
            </p>
            <button
              type="button"
              onClick={loadSampleData}
              className="h-11 rounded-xl border border-line bg-card px-4 text-sm font-medium hover:border-line-strong"
            >
              Load sample workouts
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {recent.map((w) => (
              <li
                key={w.id}
                className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card px-4 py-3.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold">{w.name}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {fmtDate(w.startedAt)}
                  </span>
                </div>
                <span className="text-[13px] leading-snug text-muted">
                  {w.exercises.map((e) => e.name).join(" · ")}
                </span>
                <div className="flex gap-4 text-[13px]">
                  <span>
                    {workoutSetCount(w)}{" "}
                    {workoutSetCount(w) === 1 ? "set" : "sets"}
                  </span>
                  <span>{workoutVolume(w).toLocaleString("en-GB")} kg</span>
                  {minutes(w) && <span>{minutes(w)}</span>}
                </div>
                <Summary workout={w} />
                {w.photoUrl && (
                  <a
                    href={w.photoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-xl"
                  >
                    {/* Public Supabase Storage link. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={w.photoUrl}
                      alt={`Progress photo from ${w.name}`}
                      loading="lazy"
                      className="max-h-64 w-full object-cover"
                    />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Stat({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-card px-3 py-3.5">
      <span className="text-xs text-muted">{label}</span>
      <span
        className={`font-display text-2xl font-bold ${accent ? "text-accent" : ""}`}
      >
        {value}
        {unit && <span className="text-sm text-muted">{unit}</span>}
      </span>
    </div>
  );
}

function Summary({ workout: w }: { workout: Workout }) {
  if (w.summaryState === "thinking") {
    return (
      <p
        aria-live="polite"
        className="flex items-center gap-2 rounded-xl bg-ink px-3 py-2.5 text-[13px] text-muted"
      >
        <span aria-hidden="true" className="animate-pulse text-base">
          🤔
        </span>
        Thinking of a summary…
      </p>
    );
  }
  if (w.summaryState === "locked") {
    return (
      <p className="rounded-xl bg-ink px-3 py-2.5 text-[13px] text-muted">
        AI summaries are part of Premium.{" "}
        <Link href="/premium" className="font-semibold text-accent underline">
          Get Premium
        </Link>
      </p>
    );
  }
  if (!w.summary) return null;
  return (
    <p
      aria-live="polite"
      className="rounded-xl bg-accent/10 px-3 py-2.5 text-sm leading-snug text-fg"
    >
      {w.summary}
    </p>
  );
}
