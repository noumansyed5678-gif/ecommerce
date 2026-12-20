# Gym Tracker: phone app

The iPhone and Android app for Gym Tracker, built with React Native and
[Expo](https://expo.dev). It uses the same Supabase backend, accounts and
roles as the website, so a workout logged on the phone shows up on the web
and the other way round. It also runs in a browser (`npm run web`).

## Run it

```bash
cd mobile
npm install
cp .env.example .env.local   # public values only: never a secret key
npx expo start
```

Then scan the QR code with **Expo Go** on your phone, or press `i` / `a` for
the iOS simulator / Android emulator, or `w` for the web.

Checks before committing:

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## How it's organised

```
mobile/src/
  app/                 Screens (Expo Router: one file per route)
    _layout.tsx        Providers + which screens each role can open
    (tabs)/            Home, Log, Progress (people who log workouts)
    users.tsx          Everyone's workouts (admins manage, readers view)
    account.tsx, login.tsx
  components/
    ui/                Reusable design-system pieces: Button, Card, Text,
                       TextField, Screen, Grid, SplitPane, StatTile, ...
    workouts/          Reusable workout pieces: WorkoutCard, WeekStrip,
                       ExerciseEditor, ExercisePicker, PhotoField, ProgressChart
  features/            State and data, one folder per area
    auth/              AuthProvider (session + role), sign-in actions
    workouts/          Query hooks, draft store, summary status
    admin/             Users, roles, deletes
  lib/                 Supabase client, query client, confirm dialog
  theme/               Design tokens and the useResponsive hook
../shared/             Workout logic and Supabase calls shared with the website
```

### State

| Kind | Where | Why |
| --- | --- | --- |
| Server data (workouts, roles, users) | TanStack Query (`features/*/hooks.ts`) | One cache, loading/error states, refresh on pull and on app focus |
| Workout being logged | Zustand store, saved on the device (`draftStore.ts`) | Survives closing the app; only saved to the account when finished |
| Sign-in | `AuthProvider` | Decides which screens exist; cleared on sign-out |
| Form fields | `useState` inside the screen | Local and short-lived |

Screens never call Supabase directly: they use the hooks, which use the
shared functions in `../shared/api.ts`. The database's row-level security
enforces every rule (owners, admins, view-only readers), so the app's
screen guards are for convenience, not security.

### Responsive layout

`useResponsive()` gives a size class from the window width: **compact**
(phones), **medium** (from 600 px: large phones, small tablets) and
**expanded** (from 1024 px: tablets, the web). `Screen` centres content at
up to 1100 px wide; `SplitPane` puts two panels side by side from medium up;
`Grid` shows one, two or three columns of cards.

### Sign-in emails

Confirmation and password-reset emails open the website, which finishes the
job; then sign in on the phone.
