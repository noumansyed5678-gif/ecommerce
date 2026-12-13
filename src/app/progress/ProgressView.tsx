"use client";

import Link from "next/link";
import { useState } from "react";
import {
  best1RM,
  fmtDate,
  fmtKg,
  prWorkoutIds,
  sortedByDate,
  topSet,
  useWorkouts,
  type SetEntry,
} from "@/lib/workouts";

const RANGES = [
  { id: "1M", days: 30, label: "1 month" },
  { id: "3M", days: 91, label: "3 months" },
  { id: "All", days: Infinity, label: "all time" },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

const W = 280;
const H = 160;

const setLabel = (s: SetEntry) =>
  s.kg === 0 ? `BW × ${s.reps}` : `${fmtKg(s.kg)} kg × ${s.reps}`;

export default function ProgressView() {
  const workouts = useWorkouts();
  const [chosen, setChosen] = useState<string | null>(null);
  const [range, setRange] = useState<RangeId>("3M");

  if (workouts === null) return <main className="flex-1" aria-busy="true" />;

  const sorted = sortedByDate(workouts);
  const names = Array.from(
    new Set(sorted.flatMap((w) => w.exercises.map((e) => e.name))),
  ).sort();

  if (names.length === 0) {
    return (
      <main className="flex flex-1 flex-col gap-5 px-5 pt-7 pb-6">
        <h1 className="font-display text-[30px] font-bold tracking-tight">
          Progress
        </h1>
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong p-4">
          <p className="text-sm text-muted">
            Finish a workout and your progress for each exercise shows up here.
          </p>
          <Link
            href="/log"
            className="flex h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-ink"
          >
            Start workout
          </Link>
        </div>
      </main>
    );
  }

  // Default to the most recently logged exercise.
  const lastLogged = sorted[sorted.length - 1].exercises[0]?.name;
  const exercise =
    chosen && names.includes(chosen) ? chosen : (lastLogged ?? names[0]);

  const prs = prWorkoutIds(workouts);
  const sessions = sorted.flatMap((w) => {
    const ex = w.exercises.find((e) => e.name === exercise);
    const top = ex && topSet(ex.sets);
    return ex && top
      ? [
          {
            id: w.id,
            date: w.startedAt,
            sets: ex.sets,
            top,
            pr: !!prs.get(w.id)?.has(exercise),
          },
        ]
      : [];
  });

  const allSets = sessions.flatMap((s) => s.sets);
  const best = topSet(allSets)!;
  const e1rm = Math.round(best1RM(allSets));

  const r = RANGES.find((x) => x.id === range)!;
  // Ranges count back from the latest session of this exercise.
  const latest = new Date(sessions[sessions.length - 1].date).getTime();
  const cutoff = latest - r.days * 86400000;
  const shown = sessions.filter((s) => new Date(s.date).getTime() >= cutoff);
  const values = shown.map((s) => s.top.kg);

  let chart: {
    line: string;
    area: string;
    last: [number, number];
    lo: number;
    hi: number;
  } | null = null;
  if (values.length >= 2) {
    const lo = Math.floor(Math.min(...values) / 5) * 5;
    const hi = Math.max(lo + 5, Math.ceil(Math.max(...values) / 5) * 5);
    const xy = values.map(
      (v, i) =>
        [
          Math.round((i / (values.length - 1)) * W),
          Math.round(H - ((v - lo) / (hi - lo)) * H),
        ] as [number, number],
    );
    const line = xy.map((p) => p.join(",")).join(" ");
    chart = {
      line,
      area: `0,${H} ${line} ${W},${H}`,
      last: xy[xy.length - 1],
      lo,
      hi,
    };
  }
  const diff = values.length >= 2 ? values[values.length - 1] - values[0] : 0;

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-7 pb-6">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-[30px] font-bold tracking-tight">
          Progress
        </h1>
        <label className="flex flex-col gap-1.5 text-xs text-muted">
          Exercise
          <select
            value={exercise}
            onChange={(e) => setChosen(e.target.value)}
            className="h-12 rounded-[14px] border border-line bg-card px-3.5 text-base font-semibold text-fg outline-none focus:border-accent"
          >
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </header>

      <section aria-label="Bests" className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-card p-3.5">
          <span className="text-xs text-muted">Best set</span>
          <span className="font-display text-2xl font-bold">
            {best.kg === 0 ? "BW" : `${fmtKg(best.kg)} kg`}{" "}
            <span className="text-[15px] text-muted">× {best.reps}</span>
          </span>
        </div>
        <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-card p-3.5">
          <span className="text-xs text-muted">Estimated 1-rep max</span>
          <span className="font-display text-2xl font-bold">
            {e1rm ? `${e1rm} kg` : "—"}
          </span>
        </div>
      </section>

      <section
        aria-labelledby="chart-h"
        className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-card p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 id="chart-h" className="text-[15px] font-semibold">
              Top set weight
            </h2>
            {chart && (
              <span className="text-[13px] text-accent">
                {diff >= 0 ? "+" : "−"}
                {fmtKg(Math.abs(diff))} kg in {r.label}
              </span>
            )}
          </div>
          <div
            role="group"
            aria-label="Time range"
            className="flex gap-1 rounded-xl bg-ink p-[3px]"
          >
            {RANGES.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={range === x.id}
                onClick={() => setRange(x.id)}
                className={`h-9 min-w-11 rounded-[9px] text-[13px] font-semibold ${
                  range === x.id
                    ? "bg-line text-fg"
                    : "text-muted hover:text-fg"
                }`}
              >
                {x.id}
              </button>
            ))}
          </div>
        </div>

        {chart ? (
          <>
            <div className="flex gap-2">
              <div
                aria-hidden="true"
                className="flex h-40 w-7 shrink-0 flex-col justify-between text-right text-xs text-muted"
              >
                <span>{chart.hi}</span>
                <span>{chart.lo}</span>
              </div>
              <div className="relative h-40 min-w-0 flex-1">
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`${exercise} top set went from ${fmtKg(values[0])} kg to ${fmtKg(values[values.length - 1])} kg over ${r.label}`}
                  className="absolute inset-0 size-full overflow-visible"
                >
                  {[0, H / 2, H].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      x2={W}
                      y1={y}
                      y2={y}
                      stroke="#2a2e34"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  <polygon
                    points={chart.area}
                    fill="#c8f25a"
                    fillOpacity="0.1"
                  />
                  <polyline
                    points={chart.line}
                    fill="none"
                    stroke="#c8f25a"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span
                  aria-hidden="true"
                  className="absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-accent"
                  style={{
                    left: `${(chart.last[0] / W) * 100}%`,
                    top: `${(chart.last[1] / H) * 100}%`,
                  }}
                />
              </div>
            </div>
            <div className="flex justify-between pl-9 text-xs text-muted">
              <span>{fmtDate(shown[0].date)}</span>
              <span>{fmtDate(shown[shown.length - 1].date)}</span>
            </div>
          </>
        ) : (
          <p className="py-6 text-center text-sm text-muted">
            Log {exercise} at least twice in this range to see a trend.
          </p>
        )}
      </section>

      <section aria-labelledby="history-h" className="flex flex-col gap-2.5">
        <h2 id="history-h" className="text-[17px] font-semibold">
          History
        </h2>
        <ul className="flex flex-col gap-2.5">
          {[...sessions]
            .reverse()
            .slice(0, 10)
            .map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-[15px] font-semibold">
                    {fmtDate(s.date)}
                  </span>
                  <span className="text-[13px] text-muted">
                    {s.sets
                      .map(
                        (x) => `${x.kg === 0 ? "BW" : fmtKg(x.kg)}×${x.reps}`,
                      )
                      .join(" · ")}
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-display text-base font-semibold">
                    {setLabel(s.top)}
                  </span>
                  {s.pr && (
                    <span className="rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                      PR
                    </span>
                  )}
                </div>
              </li>
            ))}
        </ul>
      </section>
    </main>
  );
}
