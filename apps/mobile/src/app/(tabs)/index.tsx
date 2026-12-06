import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useActivePlan, useAddWater, useFoodDay, useMe, useMilestones, useOverview, useTick, useToday, useWaterDay, useWeight } from '../../api/hooks';
import { Notice } from '../../components/ProfileForm';
import { OrbFallback } from '../../components/three/Fallbacks';
import { Scene3D } from '../../components/three/Scene3D';
import {
  AnimatedNumber,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  GlassCard,
  PressableScale,
  ProgressRing,
  Row,
  Screen,
  SectionTitle,
  SkeletonCard,
  Stagger,
  Text,
  errorMessage,
  toast,
} from '../../components/ui';
import { greetingKey, today } from '../../lib/date';
import { useSession } from '../../store/session';
import { useTheme } from '../../theme';

export default function Home() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const me = useMe();
  const plan = useActivePlan();
  const hasPlan = Boolean(plan.data);
  const todayQ = useToday(hasPlan);
  const food = useFoodDay(today());
  const water = useWaterDay();
  const overview = useOverview('week');
  const weights = useWeight('week');
  const milestones = useMilestones();
  const addWater = useAddWater();
  const tick = useTick();
  const startSetup = useSession((s) => s.startSetup);
  const setStartSetup = useSession((s) => s.setStartSetup);

  // Right after onboarding: continue to the dream-physique → plan flow once.
  useEffect(() => {
    if (startSetup && plan.isFetched && !plan.data) {
      setStartSetup(false);
      router.push('/physique');
    }
  }, [startSetup, plan.isFetched, plan.data, router, setStartSetup]);

  // Celebrate unseen milestones.
  const unseen = milestones.data?.find((m) => !m.seen);
  const shown = useRef(new Set<string>());
  useEffect(() => {
    if (!unseen || shown.current.has(unseen.id)) return;
    shown.current.add(unseen.id);
    router.push({ pathname: '/milestone', params: { id: unseen.id, type: unseen.type } });
  }, [unseen, router]);

  const refreshing = plan.isRefetching || food.isRefetching || overview.isRefetching;
  const refresh = () => {
    void plan.refetch();
    void todayQ.refetch();
    void food.refetch();
    void water.refetch();
    void overview.refetch();
    void milestones.refetch();
  };

  const streak = overview.data?.streaks.current ?? 0;
  const flags = me.data?.flags;
  const weighedToday = weights.data?.some((w) => w.date === today());
  const day = todayQ.data;
  const totals = food.data?.totals;
  const target = food.data?.target;

  const toggle = async (kind: 'workout' | 'diet', done: boolean) => {
    try {
      await tick.mutateAsync({ kind, done });
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };

  return (
    <Screen tabBarPadding refreshing={refreshing} onRefresh={refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text tone="muted" variant="label">
            {t(`greeting.${greetingKey()}`)}
          </Text>
          <Text variant="h1" numberOfLines={1}>
            {me.data?.name || t('common.appName')}
          </Text>
        </View>
        <PressableScale
          onPress={() => router.push('/settings')}
          accessibilityLabel={t('settings.title')}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: th.colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: th.colors.border }}
        >
          <Text variant="bodyStrong">{(me.data?.name || me.data?.email || '?').slice(0, 1).toUpperCase()}</Text>
        </PressableScale>
      </Row>

      {flags?.minor ? <Notice text={t('home.minor')} tone="danger" /> : flags?.needsDoctor ? <Notice text={t('home.doctor')} tone="danger" /> : null}

      {/* Streak orb hero */}
      <Stagger index={0}>
        <GlassCard padded={false}>
          <Row style={{ padding: th.spacing.lg }}>
            <Scene3D scene="orb" value={streak} fallback={<OrbFallback size={120} streak={streak} />} style={{ width: 120, height: 120 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <AnimatedNumber value={streak} variant="hero" tone="energy" />
              <Text variant="bodyStrong">{t('progress.streak')}</Text>
              <Text variant="caption" tone="muted">
                {t('progress.longest', { n: overview.data?.streaks.longest ?? 0 })}
              </Text>
            </View>
          </Row>
        </GlassCard>
      </Stagger>

      {/* Today's workout */}
      <Stagger index={1}>
        <SectionTitle title={t('home.todayWorkout')} action={hasPlan ? { label: t('plan.title'), onPress: () => router.push('/plan') } : undefined} />
        {plan.isLoading || (hasPlan && todayQ.isLoading) ? (
          <SkeletonCard lines={3} />
        ) : plan.isError ? (
          <ErrorState error={plan.error} onRetry={() => void plan.refetch()} compact />
        ) : !hasPlan ? (
          <Card>
            <EmptyState title={t('plan.noPlan')} subtitle={t('plan.noPlanSub')} action={{ label: t('physique.makePlan'), onPress: () => router.push('/physique') }} />
          </Card>
        ) : day ? (
          <Card style={{ gap: th.spacing.md }}>
            {day.isRestDay || !day.workout ? (
              <>
                <Text variant="h3">{t('home.restToday')}</Text>
                <Text tone="muted">{t('plan.restSub')}</Text>
              </>
            ) : (
              <>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="h3">{day.workout.focus}</Text>
                    <Text variant="caption" tone="muted">
                      {t('home.exercises', { count: day.workout.exercises.length, min: day.workout.durationMin })}
                    </Text>
                  </View>
                  {day.phase ? <Chip small label={day.phase} /> : null}
                </Row>
                <Button label={t('plan.startWorkout')} onPress={() => router.push('/workout')} />
              </>
            )}
            <Row>
              <Chip label={`${day.done.workout ? '✓ ' : ''}${t('plan.workoutDone')}`} selected={day.done.workout} onPress={() => void toggle('workout', !day.done.workout)} />
              <Chip label={`${day.done.diet ? '✓ ' : ''}${t('plan.dietDone')}`} selected={day.done.diet} tone="energy" onPress={() => void toggle('diet', !day.done.diet)} />
            </Row>
          </Card>
        ) : todayQ.isError ? (
          <ErrorState error={todayQ.error} onRetry={() => void todayQ.refetch()} compact />
        ) : null}
      </Stagger>

      {/* Nutrition */}
      <Stagger index={2}>
        <SectionTitle title={t('home.nutrition')} action={{ label: t('log.diary'), onPress: () => router.push('/diary') }} />
        {food.isLoading ? (
          <SkeletonCard height={140} />
        ) : food.isError ? (
          <ErrorState error={food.error} onRetry={() => void food.refetch()} compact />
        ) : totals && target ? (
          <Card onPress={() => router.push('/log')} accessibilityLabel={t('log.todayFood')}>
            <Row gap={th.spacing.xl}>
              <ProgressRing progress={totals.calories / Math.max(1, target.calories)} size={120} colors={[th.colors.energy, '#FFC07A']} accessibilityLabel={t('log.calories')}>
                <AnimatedNumber value={Math.round(totals.calories)} variant="h2" />
                <Text variant="caption" tone="muted">
                  / {target.calories} {t('common.kcal')}
                </Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: th.spacing.md }}>
                <MacroBar label={t('log.protein')} value={totals.proteinG} target={target.proteinG} color={th.colors.accent} />
                <MacroBar label={t('log.carbs')} value={totals.carbsG} target={target.carbsG} color={th.colors.accentTo} />
                <MacroBar label={t('log.fat')} value={totals.fatG} target={target.fatG} color={th.colors.energy} />
              </View>
            </Row>
          </Card>
        ) : null}
      </Stagger>

      {/* Hydration */}
      <Stagger index={3}>
        <SectionTitle title={t('home.hydration')} />
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Row gap={4} style={{ alignItems: 'flex-end' }}>
                <AnimatedNumber value={water.data?.totalMl ?? 0} variant="h1" tone="accent" />
                <Text tone="muted" variant="label" style={{ marginBottom: 6 }}>
                  / {water.data?.targetMl ?? 3000} {t('common.ml')}
                </Text>
              </Row>
              <View style={{ height: 8, width: 160, borderRadius: 4, backgroundColor: th.colors.surface, overflow: 'hidden', marginTop: 6 }}>
                <View
                  style={{
                    height: 8,
                    width: `${Math.min(100, ((water.data?.totalMl ?? 0) / (water.data?.targetMl ?? 3000)) * 100)}%`,
                    backgroundColor: th.colors.accentTo,
                  }}
                />
              </View>
            </View>
            <Row gap={th.spacing.sm}>
              {[250, 500].map((ml) => (
                <Chip key={ml} label={t('log.waterAdd', { ml })} onPress={() => addWater.mutate(ml)} />
              ))}
            </Row>
          </Row>
        </Card>
      </Stagger>

      {!weighedToday && weights.isFetched ? (
        <Stagger index={4}>
          <Card onPress={() => router.push({ pathname: '/log', params: { sheet: 'weight' } })} accessibilityLabel={t('home.weighInPrompt')}>
            <Row>
              <Text variant="h2">⚖️</Text>
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {t('home.weighInPrompt')}
              </Text>
              <Text tone="accent">→</Text>
            </Row>
          </Card>
        </Stagger>
      ) : null}
    </Screen>
  );
}

function MacroBar({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const th = useTheme();
  const pct = Math.min(1, value / Math.max(1, target));
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`${label} ${Math.round(value)} / ${target} g`}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        <Text variant="caption">
          {Math.round(value)}/{target}g
        </Text>
      </Row>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: th.colors.surface, overflow: 'hidden' }}>
        <View style={{ height: 6, width: `${pct * 100}%`, borderRadius: 3, backgroundColor: color }} />
      </View>
    </View>
  );
}
