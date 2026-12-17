"use client";

import { useState } from "react";
import { DumbbellIcon } from "@/components/icons";
import { supabase } from "@/lib/supabase";

type Mode = "signin" | "signup";

export default function LoginView() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const signingUp = mode === "signup";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const auth = supabase().auth;
    if (signingUp) {
      const { data, error } = await auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setError(friendly(error.message));
      // Supabase hides whether an email is taken: for an existing account it
      // reports success with no session and no identities, and sends nothing.
      else if (data.user && data.user.identities?.length === 0) {
        setMode("signin");
        setError(
          "There's already an account with this email (maybe from an email sign-in link). Tap “Forgot password?” below to set a password for it.",
        );
      } else if (!data.session)
        setNotice(
          `Almost there: we sent a confirmation link to ${email.trim()}. Open it, then sign in here.`,
        );
      // With a session, the sign-in gate takes you to Home.
    } else {
      const { error } = await auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) setError(friendly(error.message));
    }
    setBusy(false);
  };

  const resetPassword = async () => {
    if (!email.trim()) {
      setError("Type your email above first, then tap “Forgot password?”.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase().auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/account` },
    );
    setBusy(false);
    if (error) setError(friendly(error.message));
    else
      setNotice(
        `If ${email.trim()} has an account, a link to set a new password is on its way.`,
      );
  };

  const switchMode = () => {
    setMode(signingUp ? "signin" : "signup");
    setError(null);
    setNotice(null);
  };

  return (
    <main className="flex flex-1 flex-col justify-center gap-8 px-5 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-ink">
          <DumbbellIcon className="size-7" />
        </span>
        <h1 className="font-display text-[30px] font-bold tracking-tight">
          Gym Tracker
        </h1>
        <p className="text-sm text-muted">
          {signingUp
            ? "Create an account to save your workouts and photos."
            : "Sign in to see your workouts on any device."}
        </p>
      </div>

      <form
        onSubmit={submit}
        className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
      >
        <h2 className="text-[17px] font-semibold">
          {signingUp ? "Create account" : "Sign in"}
        </h2>

        <label htmlFor="email" className="text-xs text-muted">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="-mt-1.5 h-12 rounded-xl border border-line bg-ink px-3.5 text-base outline-none focus:border-accent"
        />

        <label htmlFor="password" className="text-xs text-muted">
          Password{signingUp ? " (at least 8 characters)" : ""}
        </label>
        <input
          id="password"
          type="password"
          required
          minLength={signingUp ? 8 : undefined}
          autoComplete={signingUp ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="-mt-1.5 h-12 rounded-xl border border-line bg-ink px-3.5 text-base outline-none focus:border-accent"
        />

        {error && (
          <p role="alert" className="text-sm text-[#ff8a7a]">
            {error}
          </p>
        )}
        {notice && (
          <p aria-live="polite" className="text-sm text-accent">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-1 h-12 rounded-xl bg-accent text-base font-semibold text-ink hover:brightness-95 disabled:opacity-60"
        >
          {busy
            ? "Please wait…"
            : signingUp
              ? "Create account"
              : "Sign in"}
        </button>

        {!signingUp && (
          <button
            type="button"
            onClick={resetPassword}
            disabled={busy}
            className="h-11 self-center px-2 text-sm text-muted underline-offset-4 hover:text-fg hover:underline"
          >
            Forgot password?
          </button>
        )}
      </form>

      <p className="text-center text-sm text-muted">
        {signingUp ? "Already have an account?" : "New here?"}{" "}
        <button
          type="button"
          onClick={switchMode}
          className="h-11 px-1 font-semibold text-fg underline-offset-4 hover:underline"
        >
          {signingUp ? "Sign in" : "Create an account"}
        </button>
      </p>
    </main>
  );
}

/** Supabase's messages, in plainer words where it helps. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "That email and password don't match. Check them, or create an account.";
  if (m.includes("email not confirmed"))
    return "Please confirm your email first: open the link we sent you, then sign in.";
  if (m.includes("already registered"))
    return "There's already an account with that email. Sign in instead.";
  if (m.includes("rate limit"))
    return "Too many emails sent just now. Please wait a few minutes and try again.";
  return message;
}
