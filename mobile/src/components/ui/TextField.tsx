import { useId } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { colors, radius, space, TOUCH } from '@/theme/tokens';
import { Text } from './Text';

type TextFieldProps = TextInputProps & {
  label?: string;
  hint?: string;
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
};

/** A labelled text input with optional hint and error message. */
export function TextField({ label, hint, error, containerStyle, style, ...rest }: TextFieldProps) {
    const id = useId();
    return (
      <View style={[styles.wrap, containerStyle]}>
        {label ? (
          <Text variant="small" tone="muted" nativeID={id}>
            {label}
          </Text>
        ) : null}
        <TextInput
          accessibilityLabelledBy={label ? id : undefined}
          aria-label={label ?? rest.accessibilityLabel}
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          {...rest}
          style={[styles.input, error ? styles.inputError : null, style]}
        />
        {error ? (
          <Text variant="small" tone="danger" role="alert">
            {error}
          </Text>
        ) : hint ? (
          <Text variant="small" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
    );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs + 2 },
  input: {
    minHeight: TOUCH + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.ink,
    color: colors.fg,
    paddingHorizontal: space.md + 2,
    fontSize: 16,
  },
  inputError: { borderColor: colors.danger },
});
