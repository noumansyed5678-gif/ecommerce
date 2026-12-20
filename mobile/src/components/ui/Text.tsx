import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { colors, type TextVariant, type as typeScale } from '@/theme/tokens';

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: 'default' | 'muted' | 'accent' | 'danger' | 'onAccent';
};

const toneColor = {
  default: colors.fg,
  muted: colors.muted,
  accent: colors.accent,
  danger: colors.danger,
  onAccent: colors.onAccent,
} as const;

/** All text in the app: one type scale, a few tones. */
export function Text({
  variant = 'body',
  tone = 'default',
  style,
  ...rest
}: TextProps) {
  return (
    <RNText
      {...rest}
      role={variant === 'title' ? 'heading' : rest.role}
      style={[typeScale[variant], { color: toneColor[tone] }, style]}
    />
  );
}
