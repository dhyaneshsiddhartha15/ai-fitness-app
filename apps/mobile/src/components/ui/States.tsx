import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, FadeInDown } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { ApiError } from '../../api/client';
import { useTheme } from '../../theme';
import { Button } from './Button';
import { Text } from './Text';

/** Shimmering placeholder block. */
export function Skeleton({ width = '100%', height = 16, radius, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const o = useSharedValue(0.45);
  useEffect(() => {
    if (!t.reduceMotion) o.value = withRepeat(withTiming(0.9, { duration: 850, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [t.reduceMotion, o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius ?? t.radii.sm, backgroundColor: t.colors.surfaceStrong }, anim, style]}
    />
  );
}

export function SkeletonCard({ lines = 3, height }: { lines?: number; height?: number }) {
  const t = useTheme();
  return (
    <View
      accessibilityLabel="Loading"
      style={{ padding: t.spacing.lg, gap: t.spacing.md, borderRadius: t.radii.xl, backgroundColor: t.colors.bgElevated, borderWidth: 1, borderColor: t.colors.border }}
    >
      {height ? (
        <Skeleton height={height} />
      ) : (
        Array.from({ length: lines }, (_, i) => <Skeleton key={i} width={i === 0 ? '55%' : i === lines - 1 ? '70%' : '100%'} height={i === 0 ? 20 : 14} />)
      )}
    </View>
  );
}

/** Friendly illustrated empty state (animated SVG). */
export function EmptyState({ title, subtitle, action, icon }: { title: string; subtitle?: string; action?: { label: string; onPress: () => void }; icon?: ReactNode }) {
  const t = useTheme();
  return (
    <Animated.View entering={t.reduceMotion ? undefined : FadeInDown.duration(400)} style={{ alignItems: 'center', padding: t.spacing.xxl, gap: t.spacing.md }}>
      {icon ?? (
        <Svg width={88} height={88} viewBox="0 0 88 88" accessibilityElementsHidden>
          <Circle cx={44} cy={44} r={40} fill={`${t.colors.accentFrom}22`} />
          <Circle cx={44} cy={44} r={26} fill={`${t.colors.accentTo}22`} />
          <Path d="M30 46 l9 9 l19 -21" stroke={t.colors.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      )}
      <Text variant="h3" center>
        {title}
      </Text>
      {subtitle ? (
        <Text tone="muted" center>
          {subtitle}
        </Text>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} full={false} size="md" /> : null}
    </Animated.View>
  );
}

export function errorMessage(e: unknown, t: (k: string) => string): string {
  if (e instanceof ApiError) {
    if (e.isNetwork) return e.code === 'OFFLINE_QUEUED' ? t('common.offlineQueued') : t('common.networkError');
    if (e.code === 'AI_DAILY_CAP') return t('common.aiCap');
    if (e.status === 429) return t('coach.rateLimited');
    return e.message;
  }
  return t('common.errorTitle');
}

export function ErrorState({ error, onRetry, compact }: { error: unknown; onRetry?: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: compact ? th.spacing.lg : th.spacing.xxl, gap: th.spacing.md }} accessibilityLiveRegion="polite">
      <Svg width={56} height={56} viewBox="0 0 56 56" accessibilityElementsHidden>
        <Circle cx={28} cy={28} r={26} fill={`${th.colors.danger}22`} />
        <Path d="M28 16 v16 M28 39 v1" stroke={th.colors.danger} strokeWidth={5} strokeLinecap="round" />
      </Svg>
      <Text variant="bodyStrong" center>
        {t('common.errorTitle')}
      </Text>
      <Text tone="muted" center variant="caption">
        {errorMessage(error, t)}
      </Text>
      {onRetry ? <Button label={t('common.retry')} onPress={onRetry} variant="secondary" size="sm" full={false} /> : null}
    </View>
  );
}
