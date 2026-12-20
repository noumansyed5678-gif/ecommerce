// Design tokens: the one place colours, spacing, type and radii are
// defined. They match the website's (src/app/globals.css) so both apps
// look the same. Components read these instead of hard-coding values.

export const colors = {
  ink: '#0F1113', // page background
  card: '#1A1D21',
  bar: '#14171A', // tab bar
  line: '#2A2E34',
  lineStrong: '#3A3F46',
  fg: '#F3F4F1',
  muted: '#A3A8AE',
  accent: '#C8F25A',
  onAccent: '#0F1113',
  danger: '#FF8A7A',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const type = {
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 16, fontWeight: '400' },
  label: { fontSize: 15, fontWeight: '600' },
  small: { fontSize: 13, fontWeight: '400' },
  tiny: { fontSize: 12, fontWeight: '500' },
} as const;

export type TextVariant = keyof typeof type;

/** Smallest comfortable touch target (Apple and Google guidelines). */
export const TOUCH = 44;

/** Width breakpoints: phones, large phones / small tablets, tablets / web. */
export const breakpoints = { medium: 600, expanded: 1024 } as const;

/** Content never stretches wider than this on tablets and the web. */
export const MAX_CONTENT_WIDTH = 1100;
