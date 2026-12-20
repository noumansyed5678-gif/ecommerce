import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, space } from '@/theme/tokens';
import { Text } from './Text';

type CardProps = {
  title?: string;
  /** Short text on the right of the title, e.g. a count. */
  meta?: string;
  inset?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** A bordered panel with an optional title row. */
export function Card({ title, meta, inset = false, style, children }: CardProps) {
  return (
    <View style={[styles.card, inset && styles.inset, style]}>
      {(title || meta) && (
        <View style={styles.header}>
          {title ? (
            <Text variant="heading" role="heading">
              {title}
            </Text>
          ) : (
            <View />
          )}
          {meta ? (
            <Text variant="small" tone="muted">
              {meta}
            </Text>
          ) : null}
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  inset: { backgroundColor: colors.ink, borderRadius: radius.md, padding: space.md },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space.md,
  },
});
