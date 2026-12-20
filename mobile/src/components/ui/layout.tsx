import { Children, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useResponsive } from '@/theme/responsive';
import { space } from '@/theme/tokens';

type GapProps = { gap?: number; style?: StyleProp<ViewStyle>; children: ReactNode };

/** Children stacked vertically with even spacing. */
export function Stack({ gap = space.md, style, children }: GapProps) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

/** Children in a row, centred vertically, wrapping when they run out of room. */
export function Row({
  gap = space.sm,
  style,
  children,
  justify = 'flex-start',
}: GapProps & { justify?: ViewStyle['justifyContent'] }) {
  return (
    <View style={[styles.row, { gap, justifyContent: justify }, style]}>{children}</View>
  );
}

/**
 * Cards in a responsive grid: one column on phones, two on tablets,
 * three on wide screens (or a fixed count when `columns` is given).
 */
export function Grid({
  children,
  gap = space.md,
  columns,
}: {
  children: ReactNode;
  gap?: number;
  columns?: number;
}) {
  const { columns: auto } = useResponsive();
  const cols = columns ?? auto;
  const items = Children.toArray(children);
  if (cols === 1) return <Stack gap={gap}>{items}</Stack>;
  // Rows of equal-width cells; a short last row keeps empty cells so its
  // cards stay the same width as the rest.
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return (
    <Stack gap={gap}>
      {rows.map((row, r) => (
        <View key={r} style={[styles.gridRow, { gap }]}>
          {Array.from({ length: cols }, (_, c) => (
            <View key={c} style={styles.cell}>
              {row[c] ?? null}
            </View>
          ))}
        </View>
      ))}
    </Stack>
  );
}

/**
 * Two panels: side by side on tablets and the web, stacked on phones.
 * The first panel is narrower.
 */
export function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  const { twoPane } = useResponsive();
  if (!twoPane)
    return (
      <Stack gap={space.xl}>
        {left}
        {right}
      </Stack>
    );
  return (
    <View style={styles.split}>
      <View style={styles.splitLeft}>{left}</View>
      <View style={styles.splitRight}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  gridRow: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xxl },
  splitLeft: { flex: 2, gap: space.xl, minWidth: 0 },
  splitRight: { flex: 3, gap: space.xl, minWidth: 0 },
});
