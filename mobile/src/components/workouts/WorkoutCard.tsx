import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import {
  durationMin,
  fmtDate,
  fmtKg,
  plural,
  workoutSetCount,
  workoutVolume,
  type Workout,
} from '@shared/workouts';
import { Badge, Card, Row, Text } from '@/components/ui';
import { colors, radius, space } from '@/theme/tokens';

type Props = {
  workout: Workout;
  /** Exercises that set a personal record in this workout. */
  prs?: Set<string>;
  /** "thinking" while the AI writes the summary, "failed" if it couldn't. */
  summaryState?: 'thinking' | 'failed';
  /** Extra controls under the card, e.g. admin delete buttons. */
  actions?: React.ReactNode;
};

/** One finished workout: totals, exercises, AI summary and photo. */
export function WorkoutCard({ workout: w, prs, summaryState, actions }: Props) {
  const minutes = durationMin(w);
  return (
    <Card>
      <Row justify="space-between">
        <View style={styles.flex}>
          <Text variant="label" numberOfLines={1}>
            {w.name}
          </Text>
          <Text variant="small" tone="muted">
            {fmtDate(w.startedAt)}
            {minutes !== null ? ` · ${minutes} min` : ''}
          </Text>
        </View>
        {prs && prs.size > 0 ? <Badge tone="accent" label={plural(prs.size, 'PR')} /> : null}
      </Row>

      <Text variant="small" tone="muted">
        {w.exercises.map((ex) => ex.name).join(', ') || 'No exercises'}
      </Text>
      <Row gap={space.lg}>
        <Text variant="small">{plural(workoutSetCount(w), 'set')}</Text>
        <Text variant="small">{fmtKg(workoutVolume(w))} kg</Text>
      </Row>

      <Summary text={w.summary} state={summaryState} />

      {w.photoUrl ? (
        <Pressable
          onPress={() => Linking.openURL(w.photoUrl!)}
          accessibilityRole="link"
          accessibilityLabel={`Open the progress photo for ${w.name}`}
        >
          <Image
            source={{ uri: w.photoUrl }}
            style={styles.photo}
            contentFit="cover"
            transition={150}
            accessibilityLabel={`Progress photo for ${w.name}`}
          />
        </Pressable>
      ) : null}

      {actions}
    </Card>
  );
}

function Summary({ text, state }: { text?: string; state?: 'thinking' | 'failed' }) {
  if (text)
    return (
      <View style={styles.summary}>
        <Text variant="small">{text}</Text>
      </View>
    );
  if (state === 'thinking')
    return (
      <Text variant="small" tone="muted" aria-live="polite">
        🤔 Thinking of a summary…
      </Text>
    );
  return null;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  summary: {
    backgroundColor: 'rgba(200, 242, 90, 0.08)',
    borderColor: 'rgba(200, 242, 90, 0.35)',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
    maxHeight: 280,
    borderRadius: radius.md,
    backgroundColor: colors.ink,
  },
});
