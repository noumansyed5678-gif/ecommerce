"use client";

import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { CloseIcon, PlusIcon } from "@/components/icons";
import { MAX_UPLOAD_BYTES, MEDIA_BUCKET, supabase } from "@/lib/supabase";

type MediaItem = {
  path: string;
  name: string;
  url: string;
  kind: "image" | "video";
};

const MB = 1024 * 1024;

export default function MediaView() {
  // undefined while we check for an existing sign-in
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-7 pb-6">
      <h1 className="font-display text-[30px] font-bold tracking-tight">
        Media
      </h1>
      {session === undefined ? (
        <div aria-busy="true" className="h-40" />
      ) : session ? (
        <Library session={session} />
      ) : (
        <SignIn />
      )}
    </main>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    setError(null);
    const { error } = await supabase().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/media` },
    });
    if (error) {
      setError(error.message);
      setState("idle");
    } else {
      setState("sent");
    }
  };

  if (state === "sent") {
    return (
      <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
        <h2 className="text-[17px] font-semibold">Check your email</h2>
        <p className="text-sm text-muted">
          We sent a sign-in link to{" "}
          <span className="text-fg">{email.trim()}</span>. Open it on this
          device to start uploading.
        </p>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="h-11 self-start rounded-xl border border-line px-4 text-sm font-medium hover:border-line-strong"
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
    >
      <h2 className="text-[17px] font-semibold">Sign in to upload</h2>
      <p className="text-sm text-muted">
        Your photos and videos are private to you. We&apos;ll email you a
        sign-in link, no password needed.
      </p>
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
      {error && (
        <p role="alert" className="text-sm text-[#ff8a7a]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={state === "sending"}
        className="h-12 rounded-xl bg-accent text-base font-semibold text-ink hover:brightness-95 disabled:opacity-60"
      >
        {state === "sending" ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}

function Library({ session }: { session: Session }) {
  const userId = session.user.id;
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const bucket = supabase().storage.from(MEDIA_BUCKET);
    const { data: files, error } = await bucket.list(userId, {
      limit: 200,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (error) {
      setError(error.message);
      return;
    }
    const real = (files ?? []).filter((f) => f.id && !f.name.startsWith("."));
    if (real.length === 0) {
      setItems([]);
      return;
    }
    const paths = real.map((f) => `${userId}/${f.name}`);
    const { data: signed, error: signError } = await bucket.createSignedUrls(
      paths,
      60 * 60,
    );
    if (signError) {
      setError(signError.message);
      return;
    }
    setItems(
      real.map((f, i) => {
        const type: string = f.metadata?.mimetype ?? "";
        return {
          path: paths[i],
          name: f.name.replace(/^\d+-/, ""),
          url: signed?.[i]?.signedUrl ?? "",
          kind: type.startsWith("video/") ? "video" : "image",
        };
      }),
    );
  }, [userId]);

  useEffect(() => {
    // Fetching on mount; state is set when the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const upload = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    setError(null);

    const bad = files.find(
      (f) => !f.type.startsWith("image/") && !f.type.startsWith("video/"),
    );
    if (bad) return setError(`${bad.name} isn't an image or video.`);
    const big = files.find((f) => f.size > MAX_UPLOAD_BYTES);
    if (big)
      return setError(
        `${big.name} is ${Math.ceil(big.size / MB)} MB. The limit is ${MAX_UPLOAD_BYTES / MB} MB per file.`,
      );

    setBusy(true);
    const bucket = supabase().storage.from(MEDIA_BUCKET);
    for (const [i, file] of files.entries()) {
      setStatus(
        files.length > 1
          ? `Uploading ${i + 1} of ${files.length}…`
          : `Uploading ${file.name}…`,
      );
      const safe = file.name.replace(/[^\w.-]+/g, "-").slice(-80);
      const { error } = await bucket.upload(
        `${userId}/${Date.now()}-${safe}`,
        file,
        { contentType: file.type, upsert: false },
      );
      if (error) {
        setError(`${file.name}: ${error.message}`);
        break;
      }
    }
    setBusy(false);
    setStatus(null);
    if (inputRef.current) inputRef.current.value = "";
    await load();
  };

  const remove = async (item: MediaItem) => {
    if (!window.confirm(`Delete ${item.name}? This can't be undone.`)) return;
    const { error } = await supabase()
      .storage.from(MEDIA_BUCKET)
      .remove([item.path]);
    if (error) setError(error.message);
    else setItems((xs) => xs?.filter((x) => x.path !== item.path) ?? null);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3 text-[13px] text-muted">
        <span className="min-w-0 truncate">
          Signed in as {session.user.email}
        </span>
        <button
          type="button"
          onClick={() => supabase().auth.signOut()}
          className="h-11 shrink-0 px-2 text-fg underline-offset-4 hover:underline"
        >
          Sign out
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <input
          ref={inputRef}
          id="media-upload"
          type="file"
          accept="image/*,video/*"
          multiple
          disabled={busy}
          onChange={(e) => upload(e.target.files)}
          className="peer sr-only"
        />
        <label
          htmlFor="media-upload"
          aria-disabled={busy}
          className={`flex h-14 cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-accent text-base font-semibold text-ink hover:brightness-95 peer-focus-visible:ring-2 peer-focus-visible:ring-fg ${
            busy ? "pointer-events-none opacity-60" : ""
          }`}
        >
          <PlusIcon />
          {busy ? "Uploading…" : "Upload photos or videos"}
        </label>
        <p className="text-center text-xs text-muted">
          Images and videos, up to {MAX_UPLOAD_BYTES / MB} MB each
        </p>
      </div>

      <p aria-live="polite" className="sr-only">
        {status}
      </p>
      {status && <p className="text-sm text-muted">{status}</p>}
      {error && (
        <p role="alert" className="text-sm text-[#ff8a7a]">
          {error}
        </p>
      )}

      <section aria-labelledby="library-h" className="flex flex-col gap-3">
        <h2 id="library-h" className="text-[17px] font-semibold">
          Your media
        </h2>
        {items === null ? (
          <div aria-busy="true" className="h-24" />
        ) : items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong p-4 text-sm text-muted">
            Nothing here yet. Upload a progress photo or a form-check video.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-2.5">
            {items.map((item) => (
              <li
                key={item.path}
                className="relative overflow-hidden rounded-2xl border border-line bg-card"
              >
                {item.kind === "video" ? (
                  <video
                    src={item.url}
                    controls
                    preload="metadata"
                    playsInline
                    className="aspect-square w-full bg-ink object-cover"
                  />
                ) : (
                  // Signed URLs from Supabase; next/image would need remote config.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={item.name}
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                )}
                <div className="flex items-center justify-between gap-1 py-1 pr-1 pl-3">
                  <span className="min-w-0 truncate text-xs text-muted">
                    {item.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    aria-label={`Delete ${item.name}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line hover:text-fg"
                  >
                    <CloseIcon />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
