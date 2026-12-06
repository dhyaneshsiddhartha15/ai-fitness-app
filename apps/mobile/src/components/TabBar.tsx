import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { PressableScale } from './ui/PressableScale';
import { Text } from './ui/Text';

const ICONS: Record<string, string> = {
  index: 'M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z',
  plan: 'M6 4 H18 V20 H6 Z M9 9 H15 M9 13 H15 M9 17 H12',
  log: 'M5 6 H19 M5 12 H19 M5 18 H13',
  progress: 'M4 19 L9 13 L13 16 L20 7 M15 7 H20 V12',
  coach: 'M4 6 H20 V16 H10 L6 20 V16 H4 Z',
};

const ORDER = ['index', 'plan', '__add__', 'log', 'progress', 'coach'] as const;

/** Floating glass tab bar with an animated indicator and a centre "+" quick-log button. */
export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const [w, setW] = useState(0);
  const slot = w / ORDER.length;
  const activeName = state.routes[state.index]?.name;
  const activeSlot = ORDER.indexOf(activeName as (typeof ORDER)[number]);
  const x = useSharedValue(0);

  useEffect(() => {
    if (activeSlot < 0 || !slot) return;
    const target = activeSlot * slot + slot / 2 - 14;
    x.value = t.reduceMotion ? target : withSpring(target, { damping: 18, stiffness: 220 });
  }, [activeSlot, slot, t.reduceMotion, x]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const labels: Record<string, string> = {
    index: tr('tabs.home'),
    plan: tr('tabs.plan'),
    log: tr('tabs.log'),
    progress: tr('tabs.progress'),
    coach: tr('tabs.coach'),
  };

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, 12), paddingHorizontal: 16 }}>
      <View
        onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
        accessibilityRole="tablist"
        style={[{ height: 68, borderRadius: t.radii.xxl, overflow: 'hidden', borderWidth: 1, borderColor: t.colors.glassBorder }, t.shadow.float]}
      >
        {Platform.OS === 'ios' ? <BlurView intensity={40} tint={t.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} /> : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'ios' ? t.colors.glass : t.colors.surfaceStrong }]} />
        {w > 0 && activeSlot >= 0 ? (
          <Animated.View style={[{ position: 'absolute', top: 6, width: 28, height: 4, borderRadius: 2, overflow: 'hidden' }, indicator]}>
            <LinearGradient colors={[t.colors.accentFrom, t.colors.accentTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
          </Animated.View>
        ) : null}
        <View style={{ flex: 1, flexDirection: 'row' }}>
          {ORDER.map((name) => {
            if (name === '__add__') return <View key={name} style={{ flex: 1 }} />;
            const route = state.routes.find((r) => r.name === name);
            if (!route) return <View key={name} style={{ flex: 1 }} />;
            const focused = activeName === name;
            const color = focused ? t.colors.accent : t.colors.textFaint;
            return (
              <PressableScale
                key={name}
                onPress={() => navigateToTab(route.key)}
                hapticOnPress="select"
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={labels[name]}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
              >
                <Svg width={24} height={24} viewBox="0 0 24 24">
                  <Path d={ICONS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </Svg>
                <Text variant="caption" style={{ color, fontSize: 10 }} numberOfLines={1}>
                  {labels[name]}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>
      {/* Floating centre "+" */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12) + 30, alignItems: 'center' }}>
        <PressableScale onPress={() => router.push('/quick-log')} hapticOnPress="press" accessibilityLabel={tr('tabs.add')} scaleTo={0.9}>
          <LinearGradient
            colors={[t.colors.accentFrom, t.colors.accentTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[{ width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: t.colors.bg }, t.shadow.glow]}
          >
            <Svg width={26} height={26} viewBox="0 0 24 24">
              <Path d="M12 5 V19 M5 12 H19" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" />
            </Svg>
          </LinearGradient>
        </PressableScale>
      </View>
    </View>
  );
}
