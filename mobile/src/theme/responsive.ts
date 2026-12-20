import { useWindowDimensions } from 'react-native';
import { breakpoints, MAX_CONTENT_WIDTH, space } from './tokens';

export type SizeClass = 'compact' | 'medium' | 'expanded';

/**
 * The current layout size, from the window width. Screens use it to pick
 * one or two columns and how many cards go in a row, so the same screen
 * works on a small phone, a tablet and a desktop browser.
 */
export function useResponsive() {
  const { width } = useWindowDimensions();
  const size: SizeClass =
    width >= breakpoints.expanded
      ? 'expanded'
      : width >= breakpoints.medium
        ? 'medium'
        : 'compact';
  const gutter = size === 'compact' ? space.xl : space.xxl;
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH) - gutter * 2;
  return {
    size,
    width,
    gutter,
    contentWidth,
    isCompact: size === 'compact',
    /** Columns for a grid of cards. */
    columns: size === 'expanded' ? 3 : size === 'medium' ? 2 : 1,
    /** Whether a screen should show its two panels side by side. */
    twoPane: size !== 'compact',
  };
}
