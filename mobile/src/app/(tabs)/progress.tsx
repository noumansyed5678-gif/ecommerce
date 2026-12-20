import { useMemo, useState } from 'react';
import { exerciseHistory, exerciseNames, fmtDate, fmtKg, plural } from '@shared/workouts';
import {
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  Row,
  Screen,
  SplitPane,
  Stack,
  StatTile,
  Text,
} from '@/components/ui';
import { ProgressChart } from '@/components/workouts/ProgressChart';
import { useWorkouts } from '@/features/workouts/hooks';
import { space } from '@/theme/tokens';

/** How one exercise has progressed: best estimated 1RM per session. */
export default function ProgressScreen() {
  const workouts = useWorkouts();
  const names = useMemo(() => exerciseNames(workouts.data ?? []), [workouts.data]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && names.includes(picked) ? picked : names[0];
  const history = useMemo(
    () => (selected && workouts.data ? exerciseHistory(workouts.data, selected) : []),
    [workouts.data, selected],
  );

  const header = <PageHeader eyebrow="Exercise" title="Progress" />;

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
  if (!selected)
    return (
      <Screen>
        {header}
        <EmptyState icon="stats-chart-outline" message="Log a workout to see your progress here." />
      </Screen>
    );

  const best = Math.max(...history.map((h) => h.best1RM));
  const last = history[history.length - 1];
  const recent = history.slice(-12);

  return (
    <Screen onRefresh={() => workouts.refetch()} refreshing={workouts.isRefetching}>
      {header}
      <Row>
        {names.map((n) => (
          <Chip key={n} label={n} selected={n === selected} onPress={() => setPicked(n)} />
        ))}
      </Row>
      <SplitPane
        left={
          <>
            <Row gap={10}>
              <StatTile label="Best est. 1RM" value={fmtKg(Math.round(best * 10) / 10)} unit=" kg" accent />
              <StatTile label="Last top set" value={`${fmtKg(last.top.kg)}×${last.top.reps}`} />
              <StatTile label="Sessions" value={String(history.length)} />
            </Row>
            <Card title={selected} meta={`Last ${plural(recent.length, 'session')}`}>
              <ProgressChart points={recent.map((h) => ({ date: h.date, value: h.best1RM }))} />
            </Card>
          </>
        }
        right={
          <Card title="History">
            <Stack gap={space.sm}>
              {[...history].reverse().map((h) => (
                <Row key={h.workoutId} justify="space-between">
                  <Text variant="small" tone="muted">
                    {fmtDate(h.date)}
                  </Text>
                  <Text variant="small">
                    {fmtKg(h.top.kg)} kg × {h.top.reps} · {plural(h.sets, 'set')}
                  </Text>
                </Row>
              ))}
            </Stack>
          </Card>
        }
      />
    </Screen>
  );
}
