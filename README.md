# Gym Tracker

Log workouts, track progress, and keep progress photos.

| Part | Folder | Built with |
| --- | --- | --- |
| Website | `src/` | Next.js, deployed on Vercel: https://gym-tracker-noumansyed.vercel.app |
| Phone app (iPhone, Android, web) | `mobile/` | React Native with Expo: see [mobile/README.md](mobile/README.md) |
| Shared workout logic and data calls | `shared/` | TypeScript, used by both apps |
| Database, storage, AI summary function | `supabase/` | Supabase: see [DATABASE.md](DATABASE.md) |

## Run the website

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Run the phone app

```bash
cd mobile
npm install
npx expo start
```

Both apps share one Supabase project, one set of accounts, and the same
roles (user, reader, admin), which the database enforces.
