import { forwardRef, useState } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { MIN_TOUCH, useTheme } from '../../theme';
import { Text } from './Text';

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  suffix?: string;
}

export const Input = forwardRef<TextInputInstance, InputProps>(function Input({ label, error, hint, suffix, style, onFocus, onBlur, ...rest }, ref) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? t.colors.danger : focused ? t.colors.accent : t.colors.border;
  return (
    <View style={{ gap: t.spacing.xs }}>
      {label ? (
        <Text variant="label" tone="muted">
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 52,
          borderRadius: t.radii.md,
          borderWidth: 1.5,
          borderColor,
          backgroundColor: t.colors.surface,
          paddingHorizontal: t.spacing.lg,
        }}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={t.colors.textFaint}
          accessibilityLabel={label ?? rest.placeholder}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[t.type.body, { flex: 1, color: t.colors.text, minHeight: MIN_TOUCH, paddingVertical: t.spacing.sm }, style]}
        />
        {suffix ? (
          <Text variant="label" tone="faint">
            {suffix}
          </Text>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="faint">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});
