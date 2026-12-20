import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { space } from '@/theme/tokens';
import { IconButton } from './misc';
import { Text } from './Text';

/**
 * The top of a screen: optional back button, an eyebrow line, the title,
 * and an optional action on the right.
 */
export function PageHeader({
  title,
  eyebrow,
  back = false,
  right,
}: {
  title: string;
  eyebrow?: string;
  back?: boolean;
  right?: ReactNode;
}) {
  return (
    <View style={styles.row}>
      {back ? (
        <IconButton
          icon="chevron-back"
          label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      ) : null}
      <View style={styles.titles}>
        {eyebrow ? (
          <Text variant="small" tone="muted">
            {eyebrow}
          </Text>
        ) : null}
        <Text variant="title" numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titles: { flex: 1, minWidth: 0, gap: 2 },
});
