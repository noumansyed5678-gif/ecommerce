import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { doneSetCount, exerciseNames, plural } from '@shared/workouts';
import {
  Button,
  EmptyState,
  Notice,
  PageHeader,
  Screen,
  Stack,
  TextField,
} from '@/components/ui';
import { ExerciseEditor } from '@/components/workouts/ExerciseEditor';
import { ExercisePicker } from '@/components/workouts/ExercisePicker';
import { PhotoField } from '@/components/workouts/PhotoField';
import { space } from '@/theme/tokens';
import { confirm } from '@/lib/confirm';
import { useDraftStore } from '@/features/workouts/draftStore';
import { useFinishWorkout, useWorkouts } from '@/features/workouts/hooks';

/** Log the workout in progress: exercises, sets, an optional photo. */
export default function LogScreen() {
  const draft = useDraftStore((s) => s.draft);
  const actions = useDraftStore.getState();
  const workouts = useWorkouts().data;
  const history = useMemo(() => workouts ?? [], [workouts]);
  const finish = useFinishWorkout();
  const [picking, setPicking] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  // Opening the tab starts a workout if none is in progress. (Only on
  // opening: after Finish or Discard the screen is left, not restarted.)
  useFocusEffect(
    useCallback(() => {
      useDraftStore.getState().start();
    }, []),
  );

  const recent = useMemo(() => exerciseNames(history), [history]);

  if (!draft) return null;

  const done = doneSetCount(draft);
  const canFinish = done > 0 && !photoBusy;

  const onFinish = () =>
    finish.mutate(draft, { onSuccess: () => router.navigate('/') });

  const onDiscard = async () => {
    const ok = await confirm('Discard this workout?', 'Everything you logged will be lost.', 'Discard');
    if (ok) {
      actions.reset();
      router.navigate('/');
    }
  };

  return (
    <Screen
      footer={
        <Stack gap={space.sm}>
          {finish.error ? (
            <Notice tone="danger">
              Couldn’t save the workout: {finish.error.message}. It’s still here, so try again.
            </Notice>
          ) : null}
          <Button
            label={done ? `Finish · ${plural(done, 'set')}` : 'Tick a set to finish'}
            icon="checkmark"
            size="lg"
            onPress={onFinish}
            disabled={!canFinish}
            loading={finish.isPending}
          />
        </Stack>
      }
    >
      <PageHeader eyebrow="Logging" title="Workout" />
      <TextField label="Name" value={draft.name} onChangeText={actions.rename} />

      <Stack gap={space.lg}>
        {draft.exercises.length === 0 && !picking ? (
          <EmptyState icon="barbell-outline" message="Add your first exercise to start logging sets." />
        ) : null}

        <Stack gap={space.lg}>
          {draft.exercises.map((ex, i) => (
            <ExerciseEditor
              key={`${ex.name}-${i}`}
              exercise={ex}
              onAddSet={() => actions.addSet(i)}
              onChangeSet={(k, patch) => actions.updateSet(i, k, patch)}
              onRemoveSet={(k) => actions.removeSet(i, k)}
              onRemove={() => actions.removeExercise(i)}
            />
          ))}
        </Stack>

        {picking ? (
          <ExercisePicker
            recent={recent}
            exclude={draft.exercises.map((e) => e.name)}
            onPick={(name) => {
              actions.addExercise(name, history);
              setPicking(false);
            }}
            onClose={() => setPicking(false)}
          />
        ) : (
          <Button label="Add exercise" icon="add" variant="secondary" size="lg" onPress={() => setPicking(true)} />
        )}
      </Stack>

      <PhotoField value={draft.photoUrl} onChange={actions.setPhoto} onBusyChange={setPhotoBusy} />

      <Button label="Discard workout" variant="danger" icon="trash-outline" onPress={onDiscard} />
    </Screen>
  );
}
