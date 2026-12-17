// Part 2: turns a logged workout into a short motivational summary.
// Receives { name, exercises: [{ name, sets: [{ kg, reps }] }] }
// Returns  { summary: string }
// Only signed-in users of the app can call it.
// The OpenRouter key is read from the Supabase secret OPENROUTER_API_KEY;
// it never leaves this function.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Free models, tried in order: OpenRouter falls back to the next one
// if the first is busy or unavailable.
const MODELS = [
  "google/gemma-4-31b-it:free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-lightning:free",
];

const INSTRUCTION =
  "You are an upbeat strength coach. Write a short motivational summary of " +
  "the workout below for the person who just finished it: at most 2 " +
  "sentences and 40 words. Mention one specific exercise and its numbers. " +
  "Plain text only: no emojis, no markdown, no quotes.";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

type SetIn = { kg?: unknown; reps?: unknown };
type ExerciseIn = { name?: unknown; sets?: unknown };

/** Turns the request into compact text, or null if it isn't a workout. */
function describe(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const { name, exercises } = body as { name?: unknown; exercises?: unknown };
  if (!Array.isArray(exercises) || exercises.length === 0) return null;

  const lines = (exercises as ExerciseIn[]).slice(0, 20).flatMap((ex) => {
    if (typeof ex?.name !== "string" || !Array.isArray(ex.sets)) return [];
    const sets = (ex.sets as SetIn[])
      .slice(0, 20)
      .map((s) => ({ kg: Number(s?.kg) || 0, reps: Number(s?.reps) || 0 }))
      .filter((s) => s.reps > 0);
    if (sets.length === 0) return [];
    const detail = sets
      .map((s) => (s.kg > 0 ? `${s.kg} kg x ${s.reps}` : `bodyweight x ${s.reps}`))
      .join(", ");
    return [`- ${ex.name.slice(0, 60)}: ${sets.length} sets (${detail})`];
  });
  if (lines.length === 0) return null;

  const title = typeof name === "string" ? name.slice(0, 60) : "Workout";
  return `${title}\n${lines.join("\n")}`;
}

/** True when the request carries a valid signed-in user's token. */
async function isSignedIn(req: Request): Promise<boolean> {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return false;
  // Ask Supabase Auth who this token belongs to; it rejects anything
  // that isn't a valid, unexpired user session.
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: {
      Authorization: auth,
      apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    },
  }).catch(() => null);
  if (!res?.ok) return false;
  const user = await res.json().catch(() => null);
  return typeof user?.id === "string";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  if (!(await isSignedIn(req))) {
    return json({ error: "Please sign in first" }, 401);
  }

  const key = Deno.env.get("OPENROUTER_API_KEY");
  if (!key) return json({ error: "AI is not set up yet" }, 503);

  const workout = describe(await req.json().catch(() => null));
  if (!workout) return json({ error: "Send a workout with exercises and sets" }, 400);

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "Gym Tracker",
      },
      body: JSON.stringify({
        models: MODELS,
        max_tokens: 200,
        messages: [
          { role: "system", content: INSTRUCTION },
          { role: "user", content: workout },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const data = await res.json().catch(() => null);
    const summary: string | undefined =
      data?.choices?.[0]?.message?.content?.trim();
    if (!res.ok || !summary) {
      console.error("OpenRouter error", res.status, data?.error?.message);
      return json({ error: "The AI couldn't write a summary right now" }, 502);
    }
    return json({ summary, model: data?.model });
  } catch (e) {
    console.error("OpenRouter request failed", e);
    return json({ error: "The AI couldn't write a summary right now" }, 502);
  }
});
