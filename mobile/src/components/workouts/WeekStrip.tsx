import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { plural, weekDays, type Workout } from '@shared/workouts';
import { Card, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

/** Monday to Sunday, with a tick on every day that has a workout. */
export function WeekStrip({ workouts, today }: { workouts: Workout[]; today: Date }) {
  const days = weekDays(workouts, today);
  const count = days.filter((d) => d.trained).length;
  return (
    <Card title="This week" meta={plural(count, 'training day')}>
      <View style={styles.row}>
        {days.map((d) => (
          <View
            key={d.date.toISOString()}
            style={styles.day}
            accessible
            accessibilityLabel={`${d.date.toLocaleDateString('en-GB', { weekday: 'long' })}: ${
              d.trained ? 'trained' : 'no workout'
            }`}
          >
            <Text variant="tiny" tone="muted">
              {d.label}
            </Text>
            <View
              style={[
                styles.dot,
                d.trained && styles.dotOn,
                d.isToday && !d.trained && styles.dotToday,
              ]}
            >
              {d.trained ? (
                <Ionicons name="checkmark" size={16} color={colors.onAccent} />
              ) : (
                <Text variant="tiny" tone="muted">
                  {d.date.getDate()}
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6, flex: 1 },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  dotToday: { borderColor: colors.accent },
});
