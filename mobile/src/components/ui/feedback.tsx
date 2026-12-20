import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, space } from '@/theme/tokens';
import { Button } from './Button';
import { Text } from './Text';

/** A centred spinner for screens and sections that are still loading. */
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

/** A friendly error with an optional Try again button. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={[styles.box, styles.error]} role="alert">
      <Text tone="danger">{message}</Text>
      {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

/** What a section shows when it has nothing yet. */
export function EmptyState({
  icon,
  message,
  action,
}: {
  icon?: ComponentProps<typeof Ionicons>['name'];
  message: string;
  action?: ReactNode;
}) {
  return (
    <View style={[styles.box, styles.empty]}>
      {icon ? <Ionicons name={icon} size={24} color={colors.muted} /> : null}
      <Text variant="small" tone="muted">
        {message}
      </Text>
      {action}
    </View>
  );
}

/** A short coloured note: a success message or a heads-up. */
export function Notice({ tone = 'muted', children }: { tone?: 'muted' | 'accent' | 'danger'; children: ReactNode }) {
  return (
    <Text variant="small" tone={tone} role={tone === 'danger' ? 'alert' : undefined} aria-live="polite">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  center: { padding: space.xxl, alignItems: 'center', justifyContent: 'center' },
  box: { borderRadius: radius.lg, padding: space.lg, gap: space.md, alignItems: 'flex-start' },
  error: { borderWidth: 1, borderColor: colors.danger },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong },
});
