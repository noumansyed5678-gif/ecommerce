import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useResponsive } from '@/theme/responsive';
import { colors, MAX_CONTENT_WIDTH, space } from '@/theme/tokens';

type ScreenProps = {
  children: ReactNode;
  /** Scroll the content (default). Turn off for screens with their own list. */
  scroll?: boolean;
  /** Pull-to-refresh handler. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Safe-area edges to pad; tabs already handle the bottom one. */
  edges?: Edge[];
  /** Pinned under the content, e.g. a Finish button. */
  footer?: ReactNode;
};

/**
 * The frame of every screen: safe areas, keyboard avoidance, scrolling,
 * responsive side padding, and a centred maximum width on tablets and the
 * web so lines don't stretch across a wide window.
 */
export function Screen({
  children,
  scroll = true,
  onRefresh,
  refreshing = false,
  edges = ['top'],
  footer,
}: ScreenProps) {
  const { gutter } = useResponsive();
  const inner = (
    <View style={[styles.content, { paddingHorizontal: gutter }]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.accent}
                />
              ) : undefined
            }
          >
            {inner}
          </ScrollView>
        ) : (
          inner
        )}
        {footer ? (
          <View style={[styles.footer, { paddingHorizontal: gutter }]}>
            <View style={styles.footerInner}>{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ink },
  scroll: { flexGrow: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingTop: space.xl,
    paddingBottom: space.xxl,
    gap: space.xl,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bar,
    paddingVertical: space.md,
  },
  footerInner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
});
