import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme';

const COUNT = 36;

function Piece({ i, w, h, colors }: { i: number; w: number; h: number; colors: string[] }) {
  const p = useSharedValue(0);
  const seed = useMemo(
    () => ({ x: ((i * 97) % 100) / 100, drift: (((i * 37) % 21) - 10) * 6, spin: 360 + ((i * 53) % 540), delay: (i % 12) * 40, size: 6 + (i % 4) * 2 }),
    [i],
  );
  useEffect(() => {
    p.value = withDelay(seed.delay, withTiming(1, { duration: 2200 + (i % 5) * 200, easing: Easing.out(Easing.quad) }));
  }, [p, seed.delay, i]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, p.value - 0.75) * 4,
    transform: [
      { translateX: seed.x * w + seed.drift * p.value },
      { translateY: -40 + p.value * (h * 0.8) },
      { rotate: `${seed.spin * p.value}deg` },
    ],
  }));
  return <Animated.View style={[{ position: 'absolute', width: seed.size, height: seed.size * 1.6, borderRadius: 2, backgroundColor: colors[i % colors.length] }, style]} />;
}

/** One-shot confetti burst. Renders nothing when reduce-motion is on. */
export function Confetti() {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  if (t.reduceMotion) return null;
  const colors = [t.colors.accentFrom, t.colors.accentTo, t.colors.energy, '#FFC94D', t.colors.success];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden>
      {Array.from({ length: COUNT }, (_, i) => (
        <Piece key={i} i={i} w={width} h={height} colors={colors} />
      ))}
    </View>
  );
}
