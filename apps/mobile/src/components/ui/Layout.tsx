import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { MIN_TOUCH, useTheme } from '../../theme';
import { haptic } from '../../lib/haptics';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/** Screen background with soft accent glows. */
export function Backdrop() {
  const t = useTheme();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.bg }]} pointerEvents="none">
      <LinearGradient
        colors={[`${t.colors.accentFrom}${t.isDark ? '30' : '18'}`, 'transparent']}
        style={{ position: 'absolute', top: -120, left: -80, width: 380, height: 380, borderRadius: 190 }}
      />
      <LinearGradient
        colors={['transparent', `${t.colors.accentTo}${t.isDark ? '1E' : '12'}`]}
        style={{ position: 'absolute', top: 160, right: -140, width: 320, height: 320, borderRadius: 160 }}
      />
    </View>
  );
}

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** Extra bottom padding so content clears the floating tab bar. */
  tabBarPadding?: boolean;
  header?: ReactNode;
  edges?: ('top' | 'bottom')[];
}

export function Screen({ children, scroll = true, refreshing = false, onRefresh, contentStyle, tabBarPadding, header, edges = ['top'] }: ScreenProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const pad: ViewStyle = {
    paddingTop: edges.includes('top') ? insets.top + t.spacing.sm : t.spacing.sm,
    paddingBottom: (tabBarPadding ? 120 : t.spacing.xxl) + (edges.includes('bottom') ? insets.bottom : 0),
    paddingHorizontal: t.spacing.xl,
    gap: t.spacing.lg,
  };
  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[pad, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} /> : undefined}
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, contentStyle]}>
          {header}
          {children}
        </View>
      )}
    </View>
  );
}

export function BackButton({ onPress }: { onPress?: () => void }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <PressableScale
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      accessibilityLabel="Back"
      style={{ width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: t.radii.md, backgroundColor: t.colors.surface, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d="M15 5 l-7 7 l7 7" stroke={t.colors.text} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </PressableScale>
  );
}

export function Header({ title, subtitle, back, right }: { title: string; subtitle?: string; back?: boolean; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}>
      {back ? <BackButton /> : null}
      <View style={{ flex: 1 }}>
        <Text variant={back ? 'h2' : 'h1'} accessibilityRole="header" numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text tone="muted" variant="label">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.spacing.sm }}>
      <Text variant="h3" accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <PressableScale onPress={action.onPress} accessibilityLabel={action.label} style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}>
          <Text variant="label" tone="accent">
            {action.label}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

/** Staggered fade-in wrapper for list items. */
export function Stagger({ index, children, style }: { index: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useTheme();
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(Math.min(index, 8) * 60).duration(380).springify().damping(18)} style={style}>
      {children}
    </Animated.View>
  );
}

/** Segmented control with a sliding animated indicator. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  const segW = w / options.length;
  useEffect(() => {
    x.value = t.reduceMotion ? idx * segW : withSpring(idx * segW, { damping: 20, stiffness: 240 });
  }, [idx, segW, t.reduceMotion, x]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width - 8)}
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', padding: 4, borderRadius: t.radii.lg, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border }}
    >
      {w > 0 ? (
        <Animated.View style={[{ position: 'absolute', top: 4, left: 4, bottom: 4, width: segW, borderRadius: t.radii.md, overflow: 'hidden' }, ind]}>
          <LinearGradient colors={[t.colors.accentFrom, t.colors.accentTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
        </Animated.View>
      ) : null}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <PressableScale
            key={o.value}
            onPress={() => {
              haptic.select();
              onChange(o.value);
            }}
            hapticOnPress={false}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={o.label}
            style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text variant="label" tone={active ? 'onAccent' : 'muted'}>
              {o.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function StatTile({ label, value, sub, accent = 'accent', children }: { label: string; value?: ReactNode; sub?: string; accent?: 'accent' | 'energy' | 'success'; children?: ReactNode }) {
  const t = useTheme();
  const color = accent === 'energy' ? t.colors.energy : accent === 'success' ? t.colors.success : t.colors.accent;
  return (
    <View
      style={{ flex: 1, minWidth: 140, padding: t.spacing.lg, borderRadius: t.radii.xl, backgroundColor: t.colors.bgElevated, borderWidth: 1, borderColor: t.colors.border, gap: t.spacing.xs }}
      accessible
      accessibilityLabel={`${label} ${typeof value === 'string' || typeof value === 'number' ? value : ''} ${sub ?? ''}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
        <Text variant="caption" tone="muted">
          {label}
        </Text>
      </View>
      {typeof value === 'string' || typeof value === 'number' ? <Text variant="h2">{value}</Text> : value}
      {sub ? (
        <Text variant="caption" tone="faint">
          {sub}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.colors.border, marginVertical: t.spacing.sm }} />;
}

export function Row({ children, gap, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: gap ?? t.spacing.md }, style]}>{children}</View>;
}
