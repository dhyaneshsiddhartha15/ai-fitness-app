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

function StepButton({ sign, disabled, label, onPress }: { sign: 1 | -1; disabled: boolean; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      hapticOnPress="select"
      accessibilityLabel={label}
      disabled={disabled}
      style={{
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        borderRadius: t.radii.md,
        backgroundColor: t.colors.surface,
        borderWidth: 1,
        borderColor: t.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text variant="h3">{sign > 0 ? '+' : '−'}</Text>
    </PressableScale>
  );
}

/** Numeric +/- control with 44pt targets. */
export function Stepper({ value, onChange, step = 1, min = 0, max = 999, label, suffix, decimals = 0 }: StepperProps) {
  const t = useTheme();
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Number(v.toFixed(decimals)))));
  return (
    <View style={{ gap: t.spacing.xs }}>
      {label ? (
        <Text variant="label" tone="muted">
          {label}
        </Text>
      ) : null}
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.md }}
        accessibilityRole="adjustable"
        accessibilityValue={{ now: value, min, max }}
      >
        <StepButton sign={-1} disabled={value <= min} label={`Decrease ${label ?? ''}`} onPress={() => set(value - step)} />
        <Text variant="h2" style={{ minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
          {value.toFixed(decimals)}
          {suffix ? <Text variant="label" tone="faint">{` ${suffix}`}</Text> : null}
        </Text>
        <StepButton sign={1} disabled={value >= max} label={`Increase ${label ?? ''}`} onPress={() => set(value + step)} />
      </View>
    </View>
  );
}
