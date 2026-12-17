# Gym Tracker database (Supabase)

Project: `ctjhodqtgcpojofifsfb` (https://ctjhodqtgcpojofifsfb.supabase.co)

Everyone signs in with email and password (Supabase Auth) before using the
app. Each person's workouts, sets, progress photos and AI summaries are saved
to their account, so they appear on any device they sign in on. The browser
keeps a copy for speed and for workouts logged while offline; they are
uploaded at the next sign-in. Table and bucket setup lives in
`supabase/migrations/`.

## Tables

### `workouts`

One row per finished workout.

| Column        | Type        | Notes                                                       |
| ------------- | ----------- | ----------------------------------------------------------- |
| `id`          | uuid        | Primary key                                                 |
| `user_id`     | uuid, null  | Owner. Empty only for test rows from before sign-in existed |
| `name`        | text        | e.g. "Tuesday workout"                                      |
| `started_at`  | timestamptz |                                                             |
| `finished_at` | timestamptz |                                                             |
| `photo_url`   | text, null  | **Optional.** Public link to the photo in `progress-photos` |
| `summary`     | text, null  | The AI's motivational summary, once written                 |
| `created_at`  | timestamptz |                                                             |

### `workout_exercises` and `exercise_sets`

Exercises (in order) and their sets (kg, reps, done) for a workout. Only the
owner can read or change them.

### Function `save_workouts(p_workouts jsonb)`

Saves whole workouts with their exercises and sets in one transaction, owned
by the caller. A workout whose id already exists is skipped, so retries are
safe. Signed-in users only; it runs with the caller's permissions.

### `user_roles`

Who has a special role. One row per user with a role: `user_id`, `role`
(`'admin'` or `'reader'`), `created_at`. Users with no row are normal users.
Each user can read only their own row.

Admins change roles with the **Role** picker on `/admin` (User, Reader,
Admin); the app always keeps at least one admin. To grant the very first
admin, or as a fallback, use the SQL editor (`'admin'` or `'reader'`):

```sql
insert into public.user_roles (user_id, role)
select id, 'reader' from auth.users where email = 'person@example.com'
on conflict (user_id) do update set role = excluded.role;
```

Make them a normal user again with
`delete from public.user_roles where user_id = (select id from auth.users where email = 'person@example.com');`.

### Role functions

- `private.is_admin()`, `private.is_reader()`, `private.can_view_all()`
  (admin or reader): used inside the rules below; not callable over the API.
- `admin_list_users()`: every user's email, join date, last sign-in, role,
  workout and photo counts. Admins and readers only.
- `admin_set_role(user_id, role)`: sets `'admin'`, `'reader'` or `null`
  (normal user). Admins only; refuses unknown users and removing the last
  admin.
- `admin_remove_photo_link(workout_id)`: clears a workout's `photo_url`
  after an admin deletes the photo. Admins only.

## Storage buckets

### `progress-photos` (public)

- Holds the optional progress photo added when logging a workout.
- **Public:** anyone with a photo's link can open it, so the website can show
  it with a plain `<img>`.
- **Allowed:** images only (JPEG, PNG, WebP, GIF, HEIC/HEIF, AVIF), up to
  **5 MB** each. The website checks this first and explains politely; the
  bucket enforces it too.
- Files are named `<user-id>/<random-id>.<ext>`.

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
- **Signed-in users only:** it checks the caller's sign-in with Supabase Auth
  and answers 401 otherwise.
- Called automatically when a workout is finished; the Home page shows a
  thinking face, then the summary below that workout.
- Code: `supabase/functions/workout-summary/index.ts`.

## Who can do what

Three roles: **users** (everyone who signs in), **readers** (view-only) and
**admins**. The database enforces all of this; the website only hides what a
person can't use.

| What                               | User              | Reader             | Admin            |
| ---------------------------------- | ----------------- | ------------------ | ---------------- |
| Pages                              | All except /admin | /admin, /account   | All              |
| See workouts, exercises, sets      | Own only          | Everyone's         | Everyone's       |
| Log, change workouts               | Own only          | No                 | Own only         |
| Delete workouts                    | Own only          | No                 | Anyone's         |
| Add progress photos / media files  | Own folder        | No                 | Own folder       |
| View progress photos               | With the link     | With the link      | With the link    |
| Delete progress photos             | No                | No                 | Anyone's         |
| See the list of users              | No                | Yes                | Yes              |
| Change roles                       | No                | No                 | Yes (keeps one admin) |
| Call `workout-summary`             | Yes               | Yes                | Yes              |

Visitors who aren't signed in are sent to `/login` and can't read any data.

Progress photos stay public so a link opens the picture; the links contain
random ids, so they can't be guessed.

## Sign-in settings (Supabase → Authentication)

- **Email provider:** on, with "Confirm email" on: new accounts confirm their
  address by email before the first sign-in.
- **URL Configuration:** Site URL `https://gym-tracker-noumansyed.vercel.app`;
  redirect URLs `https://gym-tracker-noumansyed.vercel.app/**` and
  `http://localhost:3000/**` (used by confirmation and password-reset emails).

## Website settings (Vercel → Settings → Environment Variables)

| Name                                   | Value                                       |
| -------------------------------------- | ------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://ctjhodqtgcpojofifsfb.supabase.co`  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The project's publishable key (`sb_publishable_…`) |

Both are public by design. The OpenRouter key does **not** go in Vercel.
