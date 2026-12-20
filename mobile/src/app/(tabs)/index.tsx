import { router } from 'expo-router';
import { useMemo } from 'react';
import { prWorkoutIds, sortedByDate, weekStats } from '@shared/workouts';
import {
  Button,
  EmptyState,
  ErrorState,
  Grid,
  IconButton,
  Loading,
  PageHeader,
  Row,
  Screen,
  SplitPane,
  Stack,
  StatTile,
  Text,
} from '@/components/ui';
import { WeekStrip } from '@/components/workouts/WeekStrip';
import { WorkoutCard } from '@/components/workouts/WorkoutCard';
import { useDraftStore } from '@/features/workouts/draftStore';
import { useLoadSamples, useWorkouts } from '@/features/workouts/hooks';
import { useSummaryStore } from '@/features/workouts/summaryStore';

/** This week at a glance, a button to train, and recent workouts. */
export default function HomeScreen() {
  const workouts = useWorkouts();
  const hasDraft = useDraftStore((s) => s.draft !== null);
  const summaryStatus = useSummaryStore((s) => s.status);
  const samples = useLoadSamples();

  const today = useMemo(() => new Date(), []);
  const data = workouts.data;
  const stats = useMemo(() => (data ? weekStats(data, today) : null), [data, today]);
  const prs = useMemo(() => (data ? prWorkoutIds(data) : new Map()), [data]);
  const recent = useMemo(() => (data ? sortedByDate(data).reverse().slice(0, 6) : []), [data]);

  const header = (
    <PageHeader
      eyebrow={today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
      title="Your workouts"
      right={<IconButton icon="person-outline" label="Account" onPress={() => router.push('/account')} />}
    />
  );

  if (workouts.isPending)
    return (
      <Screen>
        {header}
        <Loading />
      </Screen>
    );

  if (workouts.isError)
    return (
      <Screen>
        {header}
        <ErrorState message="Couldn’t load your workouts." onRetry={() => workouts.refetch()} />
      </Screen>
    );

  return (
    <Screen onRefresh={() => workouts.refetch()} refreshing={workouts.isRefetching}>
      {header}
      <SplitPane
        left={
          <>
            <WeekStrip workouts={workouts.data} today={today} />
            <Row gap={10}>
              <StatTile label="Workouts" value={String(stats!.workouts)} />
              <StatTile label="Volume" value={(stats!.volume / 1000).toFixed(1)} unit=" t" />
              <StatTile label="New PRs" value={String(stats!.prs)} accent />
            </Row>
            <Button
              label={hasDraft ? 'Continue workout' : 'Start workout'}
              icon="add"
              size="lg"
              onPress={() => router.push('/log')}
            />
          </>
        }
        right={
          <Stack>
            <Text variant="heading" role="heading">
              Recent
            </Text>
            {recent.length === 0 ? (
              <EmptyState
                icon="barbell-outline"
                message="No workouts yet. Start one, or load sample workouts to see how the app looks with history."
                action={
                  <Button
                    label="Load sample workouts"
                    variant="secondary"
                    loading={samples.isPending}
                    onPress={() => samples.mutate()}
                  />
                }
              />
            ) : (
              <Grid columns={1}>
                {recent.map((w) => (
                  <WorkoutCard
                    key={w.id}
                    workout={w}
                    prs={prs.get(w.id)}
                    summaryState={summaryStatus[w.id]}
                  />
                ))}
              </Grid>
            )}
            {samples.error ? (
              <ErrorState message={samples.error.message} />
            ) : null}
          </Stack>
        }
      />
    </Screen>
  );
}
