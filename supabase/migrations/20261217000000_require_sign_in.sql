-- Authentication: the whole app now needs a signed-in user.
-- Workouts, their exercises and sets belong to their owner, and only
-- signed-in users can add progress photos (into their own folder).

-- Keep the AI summary with the workout so it syncs across devices.
alter table public.workouts add column summary text;

-- Close the "anyone can add" access from Part 1.
drop policy "Anyone can add workouts" on public.workouts;
drop policy "Anyone can add progress photos" on storage.objects;

-- Signed-in users add photos only inside a folder named after them:
-- progress-photos/<user-id>/<file>. The bucket stays public to read, so
-- a photo's link still opens it. Nobody can update or delete from the site.
create policy "Signed-in users add own progress photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- New workouts always get their owner from the sign-in.
-- (Rows logged before sign-in existed keep an empty user_id and are
-- visible to nobody through the website.)
-- The existing "Own workouts" policies already cover reading, adding,
-- changing and deleting a user's own workouts, exercises and sets.


-- Saves whole workouts (with exercises and sets) in one transaction, so a
-- dropped connection never leaves half a workout. Runs as the caller, so
-- the row level security rules above still apply. A workout whose id
-- already exists is skipped, which makes retries safe.
-- p_workouts: [{ id, name, started_at, finished_at, photo_url, summary,
--               exercises: [{ name, sets: [{ kg, reps, done }] }] }]
create function public.save_workouts(p_workouts jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  w jsonb;
  ex jsonb;
  s jsonb;
  ex_pos int;
  set_pos int;
  new_ex_id uuid;
begin
  for w in select * from jsonb_array_elements(p_workouts) loop
    insert into public.workouts (id, user_id, name, started_at, finished_at, photo_url, summary)
    values (
      (w->>'id')::uuid,
      auth.uid(),
      w->>'name',
      (w->>'started_at')::timestamptz,
      (w->>'finished_at')::timestamptz,
      w->>'photo_url',
      w->>'summary'
    )
    on conflict (id) do nothing;
    if not found then
      continue;
    end if;

    ex_pos := 0;
    for ex in select * from jsonb_array_elements(coalesce(w->'exercises', '[]'::jsonb)) loop
      insert into public.workout_exercises (workout_id, position, name)
      values ((w->>'id')::uuid, ex_pos, ex->>'name')
      returning id into new_ex_id;
      ex_pos := ex_pos + 1;

      set_pos := 0;
      for s in select * from jsonb_array_elements(coalesce(ex->'sets', '[]'::jsonb)) loop
        insert into public.exercise_sets (exercise_id, position, kg, reps, done)
        values (new_ex_id, set_pos, (s->>'kg')::numeric, (s->>'reps')::int, coalesce((s->>'done')::boolean, true));
        set_pos := set_pos + 1;
      end loop;
    end loop;
  end loop;
end;
$$;

revoke execute on function public.save_workouts(jsonb) from public, anon;
grant execute on function public.save_workouts(jsonb) to authenticated;
