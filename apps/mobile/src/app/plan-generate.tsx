import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useActivePlan, useGeneratePlan } from '../api/hooks';
import { LoaderFallback } from '../components/three/Fallbacks';
import { Scene3D } from '../components/three/Scene3D';
import { Button, Card, Chip, ChipGroup, Header, Screen, Stepper, Text, errorMessage, toast } from '../components/ui';
import { useTheme } from '../theme';

const PRESETS = [1, 2, 3] as const;

export default function PlanGenerate() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const generate = useGeneratePlan();
  const existing = useActivePlan();
  const [months, setMonths] = useState<number>(3);
  const [custom, setCustom] = useState(false);
  const [statusIdx, setStatusIdx] = useState(0);
  const statuses = [t('plan.status1'), t('plan.status2'), t('plan.status3'), t('plan.status4'), t('plan.status5')];

  useEffect(() => {
    if (!generate.isPending) return;
    const id = setInterval(() => setStatusIdx((i) => Math.min(statuses.length - 1, i + 1)), 3500);
    return () => clearInterval(id);
  }, [generate.isPending, statuses.length]);

  const run = async () => {
    try {
      // 1 month = 4 weeks; others ≈ 4.33 weeks/month, capped at 52.
      setStatusIdx(0);
      const weeks = months === 1 ? 4 : Math.min(52, Math.round(months * 4.33));
      await generate.mutateAsync(weeks);
      router.replace('/plan');
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };

  if (generate.isPending) {
    return (
      <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ justifyContent: 'center', alignItems: 'center' }}>
        <Scene3D scene="loader" fallback={<LoaderFallback size={220} />} style={{ width: '100%', height: 300 }} />
        <Text variant="h2" center accessibilityRole="header">
          {t('plan.generating')}
        </Text>
        <View style={{ height: 48, justifyContent: 'center' }} accessibilityLiveRegion="polite">
          <Animated.View key={statusIdx} entering={th.reduceMotion ? undefined : FadeIn.duration(300)} exiting={th.reduceMotion ? undefined : FadeOut.duration(200)}>
            <Text tone="muted" center>
              {statuses[statusIdx]}
            </Text>
          </Animated.View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom']} header={<Header back={Boolean(existing.data) || router.canGoBack()} title={t('plan.generateTitle')} />}>
      <Text tone="muted">{t('plan.generateSub')}</Text>
      <ChipGroup>
        {PRESETS.map((m) => (
          <Chip
            key={m}
            label={t('plan.months', { count: m })}
            selected={!custom && months === m}
            onPress={() => {
              setCustom(false);
              setMonths(m);
            }}
          />
        ))}
        <Chip label={t('plan.custom')} selected={custom} onPress={() => setCustom(true)} />
      </ChipGroup>
      {custom ? (
        <Card>
          <Stepper label={t('plan.customMonths')} value={months} onChange={setMonths} min={1} max={12} />
        </Card>
      ) : null}
      <Text variant="caption" tone="faint">
        {t('common.notDoctor')}
      </Text>
      <Button label={t('plan.generate')} onPress={() => void run()} />
    </Screen>
  );
}
