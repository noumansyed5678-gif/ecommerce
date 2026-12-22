"use client";

import Link from "next/link";
import { useState } from "react";
import { BackIcon } from "@/components/icons";
import { useRole, useSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export default function AccountView() {
  const session = useSession();
  const role = useRole();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await supabase().auth.updateUser({ password });
    setBusy(false);
    if (error) setMessage({ ok: false, text: error.message });
    else {
      setPassword("");
      setMessage({ ok: true, text: "Your password has been changed." });
    }
  };

  // Pages are only shown once someone is signed in (see AuthProvider).
  if (!session) return null;

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-6">
      <header className="flex items-center gap-3">
        <Link
          href="/"
          aria-label="Back to home"
          className="flex size-11 items-center justify-center rounded-full border border-line bg-card hover:border-line-strong"
        >
          <BackIcon />
        </Link>
        <h1 className="font-display text-[30px] font-bold tracking-tight">
          Account
        </h1>
      </header>

      <section className="flex flex-col gap-1 rounded-[20px] border border-line bg-card p-4">
        <span className="text-xs text-muted">Signed in as</span>
        <span className="truncate text-base font-semibold">
          {session.user.email}
        </span>
      </section>

      {role !== "reader" && (
        <Link
          href="/premium"
          className="flex h-12 items-center justify-center rounded-2xl border border-line bg-card text-base font-semibold hover:border-line-strong"
        >
          Premium and payments
        </Link>
      )}

      <form
        onSubmit={changePassword}
        className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
      >
        <h2 className="text-[17px] font-semibold">Change password</h2>
        <label htmlFor="new-password" className="text-xs text-muted">
          New password (at least 8 characters)
        </label>
        <input
          id="new-password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="-mt-1.5 h-12 rounded-xl border border-line bg-ink px-3.5 text-base outline-none focus:border-accent"
        />
        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={`text-sm ${message.ok ? "text-accent" : "text-[#ff8a7a]"}`}
          >
            {message.text}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="h-12 rounded-xl bg-accent text-base font-semibold text-ink hover:brightness-95 disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>

      {role && (
        <Link
          href="/admin"
          className="flex h-12 items-center justify-center rounded-2xl border border-accent text-base font-semibold text-accent hover:bg-accent hover:text-ink"
        >
          {role === "admin"
            ? "Admin: users, photos and payments"
            : "View all users' workouts"}
        </Link>
      )}

      <button
        type="button"
        onClick={() => supabase().auth.signOut()}
        className="h-12 rounded-2xl border border-line bg-card text-base font-semibold hover:border-line-strong"
      >
        Sign out
      </button>
    </main>
  );
}
