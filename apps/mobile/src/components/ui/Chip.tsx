import { View } from 'react-native';
import { MIN_TOUCH, useTheme } from '../../theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: 'accent' | 'energy' | 'danger';
  small?: boolean;
}

export function Chip({ label, selected, onPress, tone = 'accent', small }: ChipProps) {
  const t = useTheme();
  const color = tone === 'energy' ? t.colors.energy : tone === 'danger' ? t.colors.danger : t.colors.accent;
  const body = (
    <View
      style={{
        minHeight: small ? 30 : MIN_TOUCH,
        paddingHorizontal: small ? t.spacing.md : t.spacing.lg,
        borderRadius: t.radii.pill,
        borderWidth: 1.5,
        borderColor: selected ? color : t.colors.border,
        backgroundColor: selected ? `${color}26` : t.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant={small ? 'caption' : 'label'} style={{ color: selected ? color : t.colors.textMuted }}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <PressableScale
      onPress={onPress}
      hapticOnPress="select"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={label}
    >
      {body}
    </PressableScale>
  );
}

export function ChipGroup({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>{children}</View>;
}
