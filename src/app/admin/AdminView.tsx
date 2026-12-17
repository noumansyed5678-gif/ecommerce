"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BackIcon } from "@/components/icons";
import {
  type AdminUser,
  deletePhoto,
  deleteWorkout,
  listUsers,
  setAdmin,
  useIsAdmin,
  userWorkouts,
} from "@/lib/admin";
import { useSession } from "@/lib/auth";
import {
  fmtDate,
  fmtKg,
  forgetWorkout,
  updateWorkout,
  type Workout,
  workoutSetCount,
  workoutVolume,
} from "@/lib/workouts";

export default function AdminView() {
  const isAdmin = useIsAdmin();

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-6">
      <header className="flex items-center gap-3">
        <Link
          href="/account"
          aria-label="Back to account"
          className="flex size-11 items-center justify-center rounded-full border border-line bg-card hover:border-line-strong"
        >
          <BackIcon />
        </Link>
        <h1 className="font-display text-[30px] font-bold tracking-tight">
          Admin
        </h1>
      </header>

      {isAdmin === undefined ? (
        <div aria-busy="true" className="h-40" />
      ) : isAdmin ? (
        <Users />
      ) : (
        <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted">
          This page is for admins only.
        </p>
      )}
    </main>
  );
}

function Users() {
  const myId = useSession()?.user.id;
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [changing, setChanging] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<{ id: string; text: string }>();

  const changeRole = async (u: AdminUser) => {
    const makeAdmin = !u.is_admin;
    const isMe = u.user_id === myId;
    const question = makeAdmin
      ? `Make ${u.email} an admin? They'll be able to see everyone's workouts and delete any workout or photo.`
      : isMe
        ? "Remove your own admin role? You'll lose access to this page."
        : `Remove admin from ${u.email}?`;
    if (!window.confirm(question)) return;
    setChanging(u.user_id);
    setRoleError(undefined);
    try {
      await setAdmin(u.user_id, makeAdmin);
      if (isMe && !makeAdmin) {
        router.push("/account");
        return;
      }
      load();
    } catch (e) {
      setRoleError({ id: u.user_id, text: (e as Error).message });
    }
    setChanging(null);
  };

  const load = useCallback(() => {
    listUsers()
      .then((u) => {
        setUsers(u);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  if (error)
    return (
      <p role="alert" className="text-sm text-[#ff8a7a]">
        {error}
      </p>
    );
  if (!users) return <div aria-busy="true" className="h-40" />;

  return (
    <section aria-labelledby="users-h" className="flex flex-col gap-3">
      <h2 id="users-h" className="text-[17px] font-semibold">
        Users <span className="font-normal text-muted">({users.length})</span>
      </h2>
      <ul className="flex flex-col gap-3">
        {users.map((u) => (
          <li
            key={u.user_id}
            className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-base font-semibold">
                  {u.email}
                </span>
                <span className="text-[13px] text-muted">
                  {u.workout_count}{" "}
                  {u.workout_count === 1 ? "workout" : "workouts"} ·{" "}
                  {u.photo_count} {u.photo_count === 1 ? "photo" : "photos"} ·
                  joined {fmtDate(u.created_at)}
                </span>
              </div>
              {u.is_admin && (
                <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-ink">
                  Admin
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={changing === u.user_id}
                onClick={() => changeRole(u)}
                className={`h-11 rounded-xl border px-4 text-sm font-medium disabled:opacity-60 ${
                  u.is_admin
                    ? "border-line text-[#ff8a7a] hover:border-[#ff8a7a]"
                    : "border-accent text-accent hover:bg-accent hover:text-ink"
                }`}
              >
                {changing === u.user_id
                  ? "Saving…"
                  : u.is_admin
                    ? "Remove admin"
                    : "Make admin"}
              </button>
              {u.workout_count > 0 && (
                <button
                  type="button"
                  aria-expanded={open === u.user_id}
                  onClick={() => setOpen(open === u.user_id ? null : u.user_id)}
                  className="h-11 rounded-xl border border-line px-4 text-sm font-medium hover:border-line-strong"
                >
                  {open === u.user_id ? "Hide workouts" : "Show workouts"}
                </button>
              )}
            </div>
            {roleError?.id === u.user_id && (
              <p role="alert" className="text-sm text-[#ff8a7a]">
                {roleError.text}
              </p>
            )}
            {open === u.user_id && (
              <UserWorkouts userId={u.user_id} onChange={load} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function UserWorkouts({
  userId,
  onChange,
}: {
  userId: string;
  onChange: () => void;
}) {
  const myId = useSession()?.user.id;
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    userWorkouts(userId)
      .then(setWorkouts)
      .catch((e: Error) => setError(e.message));
  }, [userId]);

  const run = async (
    w: Workout,
    question: string,
    action: (w: Workout) => Promise<void>,
    after: (w: Workout) => Workout | null,
  ) => {
    if (!window.confirm(question)) return;
    setBusy(w.id);
    setError(null);
    try {
      await action(w);
      const next = after(w);
      setWorkouts(
        (ws) =>
          ws?.flatMap((x) => (x.id === w.id ? (next ? [next] : []) : [x])) ??
          null,
      );
      // Keep this device's copy in step when it's the admin's own workout.
      if (userId === myId) {
        if (next) updateWorkout(w.id, { photoUrl: undefined });
        else forgetWorkout(w.id);
      }
      onChange();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  };

  if (!workouts && !error) return <div aria-busy="true" className="h-16" />;

  return (
    <div className="flex flex-col gap-2.5">
      {error && (
        <p role="alert" className="text-sm text-[#ff8a7a]">
          {error}
        </p>
      )}
      {workouts?.map((w) => (
        <article
          key={w.id}
          className="flex flex-col gap-2.5 rounded-2xl border border-line bg-ink p-3"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="truncate text-[15px] font-semibold">{w.name}</h3>
            <span className="shrink-0 text-xs text-muted">
              {fmtDate(w.startedAt)}
            </span>
          </div>
          <p className="text-[13px] text-muted">
            {w.exercises.map((ex) => ex.name).join(", ") || "No exercises"} ·{" "}
            {workoutSetCount(w)} sets · {fmtKg(workoutVolume(w))} kg
          </p>
          {w.photoUrl && (
            <a href={w.photoUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={w.photoUrl}
                alt={`Progress photo for ${w.name}`}
                className="max-h-48 rounded-xl object-cover"
              />
            </a>
          )}
          <div className="flex flex-wrap gap-2">
            {w.photoUrl && (
              <button
                type="button"
                disabled={busy === w.id}
                onClick={() =>
                  run(
                    w,
                    `Delete the photo from “${w.name}”? This can't be undone.`,
                    deletePhoto,
                    (x) => ({ ...x, photoUrl: undefined }),
                  )
                }
                className="h-11 rounded-xl border border-line px-3.5 text-sm font-medium text-[#ff8a7a] hover:border-[#ff8a7a] disabled:opacity-60"
              >
                Delete photo
              </button>
            )}
            <button
              type="button"
              disabled={busy === w.id}
              onClick={() =>
                run(
                  w,
                  `Delete “${w.name}” (${fmtDate(w.startedAt)}) and its photo? This can't be undone.`,
                  deleteWorkout,
                  () => null,
                )
              }
              className="h-11 rounded-xl border border-line px-3.5 text-sm font-medium text-[#ff8a7a] hover:border-[#ff8a7a] disabled:opacity-60"
            >
              {busy === w.id ? "Deleting…" : "Delete workout"}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
