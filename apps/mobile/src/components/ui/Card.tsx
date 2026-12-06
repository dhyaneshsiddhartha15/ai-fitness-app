import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme';
import { PressableScale } from './PressableScale';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

export function Card({ children, style, padded = true, onPress, accessibilityLabel }: CardProps) {
  const t = useTheme();
  const body = (
    <View
      style={[
        { backgroundColor: t.colors.bgElevated, borderRadius: t.radii.xl, borderWidth: 1, borderColor: t.colors.border },
        padded && { padding: t.spacing.lg },
        t.shadow.card,
        style,
      ]}
    >
      {children}
    </View>
  );
  return onPress ? (
    <PressableScale onPress={onPress} accessibilityLabel={accessibilityLabel} scaleTo={0.98}>
      {body}
    </PressableScale>
  ) : (
    body
  );
}

/**
 * Glassmorphism card. Real blur on iOS; on Android/web a translucent surface
 * (expo-blur on Android needs a BlurTargetView and is costly in scrolling lists).
 */
export function GlassCard({ children, style, padded = true, onPress, accessibilityLabel, intensity = 30 }: CardProps & { intensity?: number }) {
  const t = useTheme();
  const inner = (
    <View style={[styles.glass, { borderRadius: t.radii.xxl, borderColor: t.colors.glassBorder }, style]}>
      {Platform.OS === 'ios' ? (
        <BlurView intensity={intensity} tint={t.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'ios' ? t.colors.surface : t.colors.glass }]} />
      <View style={padded ? { padding: t.spacing.lg } : undefined}>{children}</View>
    </View>
  );
  return onPress ? (
    <PressableScale onPress={onPress} accessibilityLabel={accessibilityLabel} scaleTo={0.98}>
      {inner}
    </PressableScale>
  ) : (
    inner
  );
}

const styles = StyleSheet.create({
  glass: { overflow: 'hidden', borderWidth: 1 },
});
