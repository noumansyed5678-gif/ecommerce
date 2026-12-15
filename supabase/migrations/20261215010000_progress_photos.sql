-- Part 1: progress photos.
-- A public bucket for workout photos, an optional photo_url column on
-- workouts, and (for now) open inserts so the website can save rows and
-- photos without signing in. Nobody can delete through the website.

-- Bucket: public to read, images only, 5 MB per file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'progress-photos',
  'progress-photos',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif']
);

-- Anyone (signed in or not) may add photos. No update or delete policy,
-- so nobody can change or remove them from the website.
create policy "Anyone can add progress photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'progress-photos');

-- Optional link to the workout's photo. Rows without a photo keep null.
alter table public.workouts add column photo_url text;

-- Workouts logged without signing in have no owner.
alter table public.workouts alter column user_id drop not null;

-- Anyone may add a workout row: unowned, or owned by themselves.
create policy "Anyone can add workouts" on public.workouts
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
