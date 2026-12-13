// Checks that OPENROUTER_API_KEY (from .env.local) works.
// Runs on the server only: the key is never sent to the browser.
export async function GET() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return Response.json(
      { ok: false, error: "OPENROUTER_API_KEY is not set in .env.local" },
      { status: 500 },
    );
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "Gym Tracker",
    },
    body: JSON.stringify({
      // Claude Haiku 5.5: a cheap, fast model.
      model: "anthropic/claude-haiku-5.5",
      max_tokens: 100,
      messages: [
        {
          role: "user",
          content: "Reply with one short sentence of gym motivation.",
        },
      ],
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    return Response.json(
      {
        ok: false,
        status: res.status,
        error: data?.error?.message ?? "Request failed",
      },
      { status: 502 },
    );
  }

  return Response.json({
    ok: true,
    model: data?.model,
    reply: data?.choices?.[0]?.message?.content?.trim(),
  });
}
