import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { MIN_TOUCH, useTheme } from '../../theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'energy';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'md' | 'lg' | 'sm';
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

export function Button({ label, onPress, variant = 'primary', size = 'lg', loading, disabled, icon, full = true, style, accessibilityHint }: ButtonProps) {
  const t = useTheme();
  const height = size === 'lg' ? 56 : size === 'md' ? 48 : MIN_TOUCH;
  const inactive = disabled || loading;
  const textTone = variant === 'primary' || variant === 'energy' || variant === 'danger' ? 'onAccent' : variant === 'ghost' ? 'accent' : 'default';

  const content = (
    <View style={[styles.row, { height, paddingHorizontal: size === 'sm' ? t.spacing.lg : t.spacing.xxl }]}>
      {loading ? (
        <ActivityIndicator color={textTone === 'onAccent' ? t.colors.onAccent : t.colors.accent} />
      ) : (
        <>
          {icon}
          <Text variant={size === 'sm' ? 'label' : 'bodyStrong'} tone={textTone} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </View>
  );

  const radius = { borderRadius: t.radii.lg };
  return (
    <PressableScale
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      hapticOnPress={variant === 'primary' || variant === 'energy' ? 'press' : 'tap'}
      style={[full && { alignSelf: 'stretch' }, !full && { alignSelf: 'flex-start' }, { opacity: disabled ? 0.45 : 1 }, style]}
    >
      {variant === 'primary' || variant === 'energy' ? (
        <LinearGradient
          colors={variant === 'primary' ? [t.colors.accentFrom, t.colors.accentTo] : [t.colors.energy, '#FFB547']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[radius, variant === 'primary' && t.shadow.glow]}
        >
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            radius,
            variant === 'secondary' && { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
            variant === 'danger' && { backgroundColor: t.colors.danger },
          ]}
        >
          {content}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
