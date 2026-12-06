import { View } from 'react-native';
import { useTheme } from '../theme';
import { PressableScale } from './ui/PressableScale';
import { Text } from './ui/Text';

export function ActionTile({ icon, label, onPress, color }: { icon: string; label: string; onPress: () => void; color?: string }) {
  const th = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      style={{ flexBasis: '47%', flexGrow: 1, minHeight: 88, padding: th.spacing.lg, borderRadius: th.radii.xl, backgroundColor: th.colors.bgElevated, borderWidth: 1, borderColor: th.colors.border, gap: th.spacing.sm }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: `${color ?? th.colors.accent}26`, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="h3">{icon}</Text>
      </View>
      <Text variant="bodyStrong">{label}</Text>
    </PressableScale>
  );
}
