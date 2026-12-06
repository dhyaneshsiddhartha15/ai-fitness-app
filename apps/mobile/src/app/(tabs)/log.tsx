import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useAddWater, useFoodDay, useUndoWater, useWaterDay } from '../../api/hooks';
import { ActionTile } from '../../components/ActionTile';
import { FoodLogCard } from '../../components/FoodLogCard';
import { SleepSheet, WeightSheet } from '../../components/LogSheets';
import {
  AnimatedNumber,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Header,
  ProgressRing,
  Row,
  Screen,
  SectionTitle,
  SkeletonCard,
  Stagger,
  Text,
} from '../../components/ui';
import { today } from '../../lib/date';
import { useTheme } from '../../theme';


export default function LogTab() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ sheet?: string }>();
  const food = useFoodDay(today());
  const water = useWaterDay();
  const addWater = useAddWater();
  const undoWater = useUndoWater();
  const [sheet, setSheet] = useState<'weight' | 'sleep' | null>(null);
  const [seenParam, setSeenParam] = useState<string | undefined>(undefined);
  if (params.sheet !== seenParam) {
    setSeenParam(params.sheet);
    if (params.sheet === 'weight' || params.sheet === 'sleep') setSheet(params.sheet);
  }

  const totals = food.data?.totals;
  const target = food.data?.target;
  const remaining = totals && target ? Math.round(target.calories - totals.calories) : 0;

  return (
    <Screen
      tabBarPadding
      header={<Header title={t('log.title')} />}
      refreshing={food.isRefetching}
      onRefresh={() => {
        void food.refetch();
        void water.refetch();
      }}
    >
      <Row style={{ flexWrap: 'wrap' }} gap={th.spacing.md}>
        <ActionTile icon="📸" label={t('log.foodPhoto')} onPress={() => router.push({ pathname: '/food-entry', params: { mode: 'photo' } })} color={th.colors.energy} />
        <ActionTile icon="▦" label={t('log.barcode')} onPress={() => router.push('/barcode')} />
        <ActionTile icon="✍️" label={t('log.manual')} onPress={() => router.push({ pathname: '/food-entry', params: { mode: 'manual' } })} />
        <ActionTile icon="🏋️" label={t('log.workout')} onPress={() => router.push('/workout')} color={th.colors.success} />
        <ActionTile icon="⚖️" label={t('log.weight')} onPress={() => setSheet('weight')} color={th.colors.accentTo} />
        <ActionTile icon="🌙" label={t('log.sleep')} onPress={() => setSheet('sleep')} />
      </Row>

      {/* Water */}
      <Card>
        <Row gap={th.spacing.lg}>
          <ProgressRing progress={(water.data?.totalMl ?? 0) / (water.data?.targetMl ?? 3000)} size={88} stroke={10} colors={[th.colors.accentTo, '#7DD3FC']} accessibilityLabel={t('log.water')}>
            <Text variant="label">💧</Text>
          </ProgressRing>
          <View style={{ flex: 1, gap: th.spacing.sm }}>
            <Row gap={4} style={{ alignItems: 'flex-end' }}>
              <AnimatedNumber value={water.data?.totalMl ?? 0} variant="h2" tone="accent" />
              <Text variant="caption" tone="muted" style={{ marginBottom: 4 }}>
                / {water.data?.targetMl ?? 3000} {t('common.ml')}
              </Text>
            </Row>
            <Row gap={th.spacing.sm} style={{ flexWrap: 'wrap' }}>
              {[150, 250, 500].map((ml) => (
                <Chip key={ml} small label={t('log.waterAdd', { ml })} onPress={() => addWater.mutate(ml)} />
              ))}
              {water.data && water.data.entries > 0 ? <Chip small label={t('log.undo')} onPress={() => undoWater.mutate()} tone="danger" /> : null}
            </Row>
          </View>
        </Row>
      </Card>

      <SectionTitle title={t('log.todayFood')} action={{ label: t('log.diary'), onPress: () => router.push('/diary') }} />
      {totals && target ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Text variant="caption" tone="muted">
                {t('log.calories')}
              </Text>
              <Text variant="h2">
                {Math.round(totals.calories)} <Text variant="label" tone="faint">/ {target.calories}</Text>
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text variant="caption" tone="muted">
                {t('log.protein')}
              </Text>
              <Text variant="h2" tone="accent">
                {Math.round(totals.proteinG)}g <Text variant="label" tone="faint">/ {target.proteinG}g</Text>
              </Text>
            </View>
          </Row>
          <Text variant="caption" tone={remaining >= 0 ? 'muted' : 'warning'} style={{ marginTop: th.spacing.xs }}>
            {remaining >= 0 ? t('log.remaining', { n: remaining }) : t('log.over', { n: -remaining })} {t('common.kcal')}
          </Text>
        </Card>
      ) : null}
      {food.isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : food.isError ? (
        <ErrorState error={food.error} onRetry={() => void food.refetch()} />
      ) : !food.data?.logs.length ? (
        <EmptyState
          title={t('log.noFood')}
          subtitle={t('log.noFoodSub')}
          action={{ label: t('log.foodPhoto'), onPress: () => router.push({ pathname: '/food-entry', params: { mode: 'photo' } }) }}
        />
      ) : (
        food.data.logs.map((l, i) => (
          <Stagger key={l.id ?? l._id} index={i}>
            <FoodLogCard log={l} />
          </Stagger>
        ))
      )}

      <WeightSheet visible={sheet === 'weight'} onClose={() => setSheet(null)} />
      <SleepSheet visible={sheet === 'sleep'} onClose={() => setSheet(null)} />
    </Screen>
  );
}
