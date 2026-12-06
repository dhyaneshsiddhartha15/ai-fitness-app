import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../theme';

/** Shared looping 0..1 driver (static when reduce-motion is on). */
function useLoop(duration: number) {
  const { reduceMotion } = useTheme();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    v.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false);
  }, [duration, reduceMotion, v]);
  return v;
}

/** Animated SVG dumbbell (fallback for the 3D hero). */
export function DumbbellFallback({ size = 220 }: { size?: number }) {
  const t = useTheme();
  const v = useLoop(4000);
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.sin(v.value * Math.PI * 2) * 10}deg` }, { translateY: Math.sin(v.value * Math.PI * 2) * 6 }],
  }));
  return (
    <View style={{ width: '100%', height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden>
      <Animated.View style={style}>
        <Svg width={size * 1.3} height={size * 0.7} viewBox="0 0 260 140">
          <Defs>
            <LinearGradient id="db" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={t.colors.accentFrom} />
              <Stop offset="1" stopColor={t.colors.accentTo} />
            </LinearGradient>
          </Defs>
          <Rect x={60} y={63} width={140} height={14} rx={7} fill="#C9CEDA" />
          <Rect x={30} y={20} width={30} height={100} rx={10} fill="url(#db)" />
          <Rect x={200} y={20} width={30} height={100} rx={10} fill="url(#db)" />
          <Rect x={12} y={38} width={20} height={64} rx={8} fill={t.colors.accentTo} />
          <Rect x={228} y={38} width={20} height={64} rx={8} fill={t.colors.accentTo} />
          <Rect x={4} y={58} width={10} height={24} rx={4} fill={t.colors.energy} />
          <Rect x={246} y={58} width={10} height={24} rx={4} fill={t.colors.energy} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Pulsing gradient orb (fallback for the streak orb). */
export function OrbFallback({ size = 140, streak = 0 }: { size?: number; streak?: number }) {
  const t = useTheme();
  const v = useLoop(2200);
  const heat = Math.min(1, streak / 30);
  const glow = useAnimatedProps(() => ({ r: 44 + Math.sin(v.value * Math.PI * 2) * 4, opacity: 0.25 + heat * 0.3 }));
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * 360}deg` }] }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="orb" cx="40%" cy="35%" r="65%">
            <Stop offset="0" stopColor="#FFE2B8" />
            <Stop offset="0.5" stopColor={t.colors.energy} />
            <Stop offset="1" stopColor="#C2410C" />
          </RadialGradient>
        </Defs>
        <AnimatedCircle cx={50} cy={50} fill={t.colors.energy} animatedProps={glow} />
        <Circle cx={50} cy={50} r={32} fill="url(#orb)" />
      </Svg>
      <Animated.View style={[{ position: 'absolute', width: size, height: size }, ring]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} stroke={t.colors.accentFrom} strokeWidth={1.5} strokeDasharray="6 10" fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Spinning rings (fallback for the plan-loading scene). */
export function LoaderFallback({ size = 200 }: { size?: number }) {
  const t = useTheme();
  const v = useLoop(1800);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * 360}deg` }] }));
  const b = useAnimatedStyle(() => ({ transform: [{ rotate: `${-v.value * 540}deg` }] }));
  const ring = (r: number, color: string, dash: string) => (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={r} stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={dash} fill="none" />
    </Svg>
  );
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }} accessibilityElementsHidden>
      <Animated.View style={[{ position: 'absolute' }, a]}>{ring(42, t.colors.accentFrom, '60 200')}</Animated.View>
      <Animated.View style={[{ position: 'absolute' }, b]}>{ring(32, t.colors.accentTo, '40 160')}</Animated.View>
      <Svg width={size * 0.3} height={size * 0.3} viewBox="0 0 30 30">
        <Circle cx={15} cy={15} r={10} fill={t.colors.energy} />
      </Svg>
    </View>
  );
}

/** Bobbing trophy (fallback for the 3D trophy). */
export function TrophyFallback({ size = 180 }: { size?: number }) {
  const v = useLoop(2400);
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: Math.sin(v.value * Math.PI * 2) * 6 }] }));
  return (
    <View style={{ width: '100%', height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden>
      <Animated.View style={s}>
        <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="tr" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFE08A" />
              <Stop offset="1" stopColor="#E0A100" />
            </LinearGradient>
          </Defs>
          <G>
            <Path d="M30 14 h40 v18 a20 20 0 0 1 -40 0 z" fill="url(#tr)" />
            <Path d="M30 20 h-10 a10 10 0 0 0 12 16 M70 20 h10 a10 10 0 0 1 -12 16" stroke="#E0A100" strokeWidth={4} fill="none" />
            <Rect x={46} y={52} width={8} height={18} fill="#E0A100" />
            <Rect x={32} y={70} width={36} height={12} rx={3} fill="#7C5CFF" />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}
