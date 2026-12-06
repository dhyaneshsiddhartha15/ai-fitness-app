import { useEffect, useRef, useState } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { useTheme, type TextVariant } from '../../theme';
import { Text } from './Text';

interface Props {
  value: number;
  decimals?: number;
  duration?: number;
  variant?: TextVariant;
  suffix?: string;
  style?: StyleProp<TextStyle>;
  tone?: 'default' | 'accent' | 'energy' | 'muted';
}

/** Counts up/down to `value` with an ease-out curve (instant with reduce-motion). */
export function AnimatedNumber({ value, decimals = 0, duration = 700, variant = 'number', suffix, style, tone = 'default' }: Props) {
  const { reduceMotion } = useTheme();
  const [shown, setShown] = useState(reduceMotion ? value : 0);
  const from = useRef(shown);
  useEffect(() => {
    if (reduceMotion) {
      setShown(value);
      return;
    }
    const start = Date.now();
    const a = from.current;
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = a + (value - a) * eased;
      setShown(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduceMotion]);
  return (
    <Text variant={variant} tone={tone} style={[{ fontVariant: ['tabular-nums'] }, style]} accessibilityLabel={`${value.toFixed(decimals)}${suffix ?? ''}`}>
      {shown.toFixed(decimals)}
      {suffix}
    </Text>
  );
}
