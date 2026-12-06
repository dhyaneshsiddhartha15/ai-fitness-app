import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useMarkMilestoneSeen } from '../api/hooks';
import { Confetti } from '../components/Confetti';
import { TrophyFallback } from '../components/three/Fallbacks';
import { Scene3D } from '../components/three/Scene3D';
import { Button, Text } from '../components/ui';
import { haptic } from '../lib/haptics';
import { useTheme } from '../theme';

/** Milestone celebration: 3D trophy (SVG fallback) + confetti. */
export default function Milestone() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const { id, type } = useLocalSearchParams<{ id?: string; type?: string }>();
  const seen = useMarkMilestoneSeen();

  useEffect(() => {
    haptic.success();
    if (id) seen.mutate(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <View style={{ flex: 1, backgroundColor: th.colors.overlay, justifyContent: 'center', padding: th.spacing.xl }}>
      <Animated.View
        entering={th.reduceMotion ? undefined : ZoomIn.springify().damping(14)}
        accessibilityViewIsModal
        style={[{ backgroundColor: th.colors.bgElevated, borderRadius: th.radii.xxl, padding: th.spacing.xl, gap: th.spacing.md, borderWidth: 1, borderColor: th.colors.border }, th.shadow.float]}
      >
        <Scene3D scene="trophy" fallback={<TrophyFallback size={200} />} style={{ height: 220 }} />
        <Text variant="label" tone="energy" center>
          {t('progress.trophy')}
        </Text>
        <Text variant="h1" center accessibilityRole="header">
          {type ? t(`enums.milestone.${type}`, { defaultValue: type }) : ''}
        </Text>
        <Button label={t('common.continue')} onPress={() => router.back()} />
      </Animated.View>
      <Confetti />
    </View>
  );
}
