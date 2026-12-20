import { StyleSheet, View } from 'react-native';
import { fmtKg } from '@shared/workouts';
import { Text } from '@/components/ui';
import { colors, radius, space } from '@/theme/tokens';

type Point = { date: string; value: number };

/**
 * A simple bar chart of estimated one-rep max per session. Built from
 * plain views so it works the same on phones and the web, with a text
 * summary for screen readers.
 */
export function ProgressChart({ points, height = 160 }: { points: Point[]; height?: number }) {
  if (points.length === 0) return null;
  const max = Math.max(...points.map((p) => p.value), 1);
  const first = points[0];
  const last = points[points.length - 1];
  const change = last.value - first.value;
  const summary = `Estimated one-rep max went from ${fmtKg(first.value)} to ${fmtKg(
    last.value,
  )} kilograms over ${points.length} sessions.`;

  return (
    <View accessible accessibilityLabel={summary} style={styles.wrap}>
      <View style={[styles.bars, { height }]}>
        {points.map((p, i) => {
          const isLast = i === points.length - 1;
          return (
            <View key={`${p.date}-${i}`} style={styles.barSlot}>
              <View
                style={[
                  styles.bar,
                  { height: Math.max(4, (p.value / max) * height) },
                  isLast && styles.barLast,
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.axis}>
        <Text variant="tiny" tone="muted">
          {new Date(first.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        </Text>
        <Text variant="tiny" tone={change >= 0 ? 'accent' : 'danger'}>
          {change >= 0 ? '+' : ''}
          {fmtKg(change)} kg
        </Text>
        <Text variant="tiny" tone="muted">
          {new Date(last.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  barSlot: { flex: 1, justifyContent: 'flex-end', height: '100%' },
  bar: { backgroundColor: colors.lineStrong, borderRadius: radius.sm / 2 },
  barLast: { backgroundColor: colors.accent },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
