# Gym Tracker database (Supabase)

Project: `ctjhodqtgcpojofifsfb` (https://ctjhodqtgcpojofifsfb.supabase.co)

The website keeps each person's full workout history in their browser
(local storage). When a workout is finished it is also saved as a row in
Supabase, with its optional progress photo. Table and bucket setup lives in
`supabase/migrations/`.

## Tables

### `workouts`

One row per finished workout.

| Column        | Type        | Notes                                                       |
| ------------- | ----------- | ----------------------------------------------------------- |
| `id`          | uuid        | Primary key                                                 |
| `user_id`     | uuid, null  | Owner when signed in; empty for workouts logged without it  |
| `name`        | text        | e.g. "Tuesday workout"                                      |
| `started_at`  | timestamptz |                                                             |
| `finished_at` | timestamptz |                                                             |
| `photo_url`   | text, null  | **Optional.** Public link to the photo in `progress-photos` |
| `created_at`  | timestamptz |                                                             |

### `workout_exercises` and `exercise_sets`

Exercises (in order) and their sets (kg, reps, done) for a workout. Owner-only;
the website does not write to them yet.

## Storage buckets

### `progress-photos` (public)

- Holds the optional progress photo added when logging a workout.
- **Public:** anyone with a photo's link can open it, so the website can show
  it with a plain `<img>`.
- **Allowed:** images only (JPEG, PNG, WebP, GIF, HEIC/HEIF, AVIF), up to
  **5 MB** each. The website checks this first and explains politely; the
  bucket enforces it too.
- Files are named `YYYY-MM-DD/<random-id>.<ext>`.

### `media` (private)

Photos and videos for the Media page, up to 50 MB each. Only the signed-in
owner can upload, view, replace or delete files in their own folder
(`<user-id>/…`).

## Edge function

### `workout-summary`

`POST https://ctjhodqtgcpojofifsfb.supabase.co/functions/v1/workout-summary`

- **Receives:** `{ "name": "Push Day", "exercises": [{ "name": "Bench Press", "sets": [{ "kg": 60, "reps": 8 }] }] }`
- **Returns:** `{ "summary": "…" }`, a motivational summary of at most 2
  sentences, or `{ "error": "…" }` if the AI couldn't answer.
- **Model:** `google/gemma-4-31b-it:free` on OpenRouter, falling back to
  `z-ai/glm-5.3:free` and `nvidia/nemotron-3.5-lightning:free`.
- **Secret:** reads the OpenRouter key from the Supabase secret
  `OPENROUTER_API_KEY`. The key is never in the code, the website, Vercel or
  the browser.
- Called automatically when a workout is finished; the Home page shows a
  thinking face, then the summary below that workout.
- Code: `supabase/functions/workout-summary/index.ts`.

## What's open for now

| What                                | Who                                          |
| ----------------------------------- | -------------------------------------------- |
| Add photos to `progress-photos`     | **Anyone**, signed in or not                 |
| View photos in `progress-photos`    | **Anyone** with the link (public bucket)     |
| Change or delete those photos       | **Nobody** from the website (dashboard only) |
| Add rows to `workouts`              | **Anyone**; unowned, or owned by themselves  |
| Read rows in `workouts`             | Only the signed-in owner of each row         |
| Call `workout-summary`              | **Anyone** (no sign-in check)                |
| Everything in the `media` bucket    | Only the signed-in owner                     |

To tighten later: require sign-in to add photos and rows, make
`progress-photos` private with signed links, and require a signed-in user to
call `workout-summary`.

## Website settings (Vercel → Settings → Environment Variables)

| Name                                   | Value                                       |
| -------------------------------------- | ------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://ctjhodqtgcpojofifsfb.supabase.co`  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The project's publishable key (`sb_publishable_…`) |

Both are public by design. The OpenRouter key does **not** go in Vercel.
