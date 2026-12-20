import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, space, TOUCH } from '@/theme/tokens';
import { Text } from './Text';

/** A big number with a label, for stats rows. */
export function StatTile({
  label,
  value,
  unit,
  accent = false,
}: {
  label: string;
  value: string;
  unit?: string;
  accent?: boolean;
}) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}${unit ?? ''}`}>
      <Text variant="small" tone="muted">
        {label}
      </Text>
      <Text variant="title" tone={accent ? 'accent' : 'default'} style={styles.tileValue}>
        {value}
        {unit ? (
          <Text variant="small" tone="muted">
            {unit}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}

/** A small rounded label, e.g. a role or a PR marker. */
export function Badge({ label, tone = 'outline' }: { label: string; tone?: 'accent' | 'outline' }) {
  return (
    <View style={[styles.badge, tone === 'accent' ? styles.badgeAccent : styles.badgeOutline]}>
      <Text variant="tiny" tone={tone === 'accent' ? 'onAccent' : 'default'}>
        {label}
      </Text>
    </View>
  );
}

/** A round icon-only button with an accessible name. */
export function IconButton({
  icon,
  label,
  onPress,
  tone = 'default',
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={20} color={tone === 'danger' ? colors.danger : colors.fg} />
    </Pressable>
  );
}

/** A row of choices where exactly one is selected (e.g. a user's role). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled = false,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => !selected && onChange(o.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            style={[styles.segment, selected && styles.segmentOn, disabled && { opacity: 0.55 }]}
          >
            <Text variant="small" tone={selected ? 'onAccent' : 'default'} style={styles.segmentText}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A tappable chip, e.g. an exercise to pick. */
export function Chip({ label, selected = false, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <Text variant="small" tone={selected ? 'onAccent' : 'default'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 96,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md + 2,
    gap: space.xs,
  },
  tileValue: { fontSize: 24 },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeAccent: { backgroundColor: colors.accent },
  badgeOutline: { borderWidth: 1, borderColor: colors.lineStrong },
  iconButton: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segments: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 3,
    gap: 3,
    alignSelf: 'flex-start',
  },
  segment: {
    minHeight: TOUCH - 6,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: { backgroundColor: colors.accent },
  segmentText: { fontWeight: '600' },
  chip: {
    minHeight: 36,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});
