import { View } from 'react-native';
import { MIN_TOUCH, useTheme } from '../../theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface StepperProps {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  label?: string;
  suffix?: string;
  decimals?: number;
}

/** Numeric +/- control with 44pt targets. */
export function Stepper({ value, onChange, step = 1, min = 0, max = 999, label, suffix, decimals = 0 }: StepperProps) {
  const t = useTheme();
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Number(v.toFixed(decimals)))));
  const Btn = ({ sign }: { sign: 1 | -1 }) => (
    <PressableScale
      onPress={() => set(value + sign * step)}
      hapticOnPress="select"
      accessibilityLabel={`${sign > 0 ? 'Increase' : 'Decrease'} ${label ?? ''}`}
      disabled={sign > 0 ? value >= max : value <= min}
      style={{
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        borderRadius: t.radii.md,
        backgroundColor: t.colors.surface,
        borderWidth: 1,
        borderColor: t.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="h3">{sign > 0 ? '+' : '−'}</Text>
    </PressableScale>
  );
  return (
    <View style={{ gap: t.spacing.xs }}>
      {label ? (
        <Text variant="label" tone="muted">
          {label}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }} accessibilityRole="adjustable" accessibilityValue={{ now: value, min, max }}>
        <Btn sign={-1} />
        <Text variant="h2" style={{ minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
          {value.toFixed(decimals)}
          {suffix ? <Text variant="label" tone="faint">{` ${suffix}`}</Text> : null}
        </Text>
        <Btn sign={1} />
      </View>
    </View>
  );
}
