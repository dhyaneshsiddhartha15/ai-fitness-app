import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useActivePlan, useAdaptiveCheck, useTick, useToday, useWeek } from '../../api/hooks';
import { ExerciseRow, MealsCard, Roadmap } from '../../components/PlanParts';
import { Notice } from '../../components/ProfileForm';
import {
  Button,
  Card,
  Chip,
  ChipGroup,
  EmptyState,
  ErrorState,
  GlassCard,
  Header,
  PressableScale,
  Row,
  Screen,
  SectionTitle,
  Segmented,
  SkeletonCard,
  Stagger,
  Text,
  errorMessage,
  toast,
} from '../../components/ui';
import { formatDay, today, weekdayShort } from '../../lib/date';
import { useTheme } from '../../theme';

export default function PlanTab() {
  const { t, i18n } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const plan = useActivePlan();
  const [view, setView] = useState<'day' | 'week'>('day');
  const [weekN, setWeekN] = useState<number | undefined>(undefined);
  const [selected, setSelected] = useState<string>(today());
  const hasPlan = Boolean(plan.data);
  const day = useToday(hasPlan);
  const week = useWeek(weekN, hasPlan);
  const tick = useTick();
  const adaptive = useAdaptiveCheck();

  if (plan.isLoading) {
    return (
      <Screen tabBarPadding header={<Header title={t('plan.title')} />}>
        <SkeletonCard lines={4} />
        <SkeletonCard height={200} />
      </Screen>
    );
  }
  if (plan.isError) {
    return (
      <Screen tabBarPadding header={<Header title={t('plan.title')} />}>
        <ErrorState error={plan.error} onRetry={() => void plan.refetch()} />
      </Screen>
    );
  }
  if (!plan.data) {
    return (
      <Screen tabBarPadding header={<Header title={t('plan.title')} />}>
        <EmptyState title={t('plan.noPlan')} subtitle={t('plan.noPlanSub')} action={{ label: t('plan.generate'), onPress: () => router.push('/plan-generate') }} />
      </Screen>
    );
  }

  const p = plan.data;
  const c = p.content;
  const currentWeek = week.data?.currentWeek ?? 1;
  const currentMonth = Math.min(12, Math.floor((currentWeek - 1) / 4.33) + 1);
  const lang = i18n.language === 'hi' ? 'hi' : 'en';

  const doTick = async (kind: 'workout' | 'diet', done: boolean, date?: string) => {
    try {
      await tick.mutateAsync({ kind, done, date });
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };

  const runAdaptive = async () => {
    try {
      const r = await adaptive.mutateAsync();
      if (r.action === 'adapt') toast.success(`${t('plan.adapted')}: ${r.reason[lang]}`);
      else toast.info(r.why === 'cooldown' ? t('plan.cooldown') : t('plan.onTrack'));
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };

  const selectedDay = week.data?.days.find((d) => d.date === selected);

  return (
    <Screen
      tabBarPadding
      refreshing={plan.isRefetching}
      onRefresh={() => {
        void plan.refetch();
        void day.refetch();
        void week.refetch();
      }}
      header={<Header title={c.title} subtitle={`${t('plan.versionN', { n: p.version })} · ${formatDay(p.startDate, i18n.language)} → ${formatDay(p.endDate, i18n.language)}`} />}
    >
      {p.reason ? <Notice text={`${t('plan.adapted')}: ${p.reason[lang]}`} /> : null}
      {p.warnings.length ? <Notice text={p.warnings.join('\n')} tone="danger" /> : null}

      {/* Why this schedule */}
      <Stagger index={0}>
        <GlassCard style={{ gap: th.spacing.md }}>
          <Text variant="label" tone="accent">
            {t('plan.whySchedule')}
          </Text>
          <Row>
            <Chip label={t('plan.workoutDays', { count: c.workoutDaysPerWeek })} selected />
            <Chip label={t('plan.restDays', { count: c.restDaysPerWeek })} selected tone="energy" />
          </Row>
          <Text>{c.whyThisSchedule}</Text>
          <Text variant="caption" tone="muted">
            {c.realisticExpectation}
          </Text>
        </GlassCard>
      </Stagger>

      {p.safetyAdjustments.length ? (
        <ChipGroup>
          {p.safetyAdjustments.map((a) => (
            <Chip key={a} small label={`🛡 ${t(`safety.${a}`, { defaultValue: t('plan.safetyAdjusted') })}`} />
          ))}
        </ChipGroup>
      ) : null}

      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'day', label: t('plan.dayView') },
          { value: 'week', label: t('plan.weekView') },
        ]}
      />

      {view === 'day' ? (
        day.isLoading ? (
          <SkeletonCard lines={5} />
        ) : day.isError ? (
          <ErrorState error={day.error} onRetry={() => void day.refetch()} compact />
        ) : day.data ? (
          <>
            <Card style={{ gap: th.spacing.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text variant="caption" tone="muted">
                    {t('plan.weekN', { n: day.data.week, total: day.data.totalWeeks })} {day.data.phase ? `· ${day.data.phase}` : ''}
                  </Text>
                  <Text variant="h3">{day.data.workout ? day.data.workout.focus : t('plan.rest')}</Text>
                </View>
                {day.data.workout ? (
                  <Text variant="caption" tone="muted">
                    {day.data.workout.durationMin} {t('common.min')}
                  </Text>
                ) : null}
              </Row>
              {day.data.workout ? (
                day.data.workout.exercises.map((e, i) => <ExerciseRow key={`${e.name}-${i}`} e={e} index={i} />)
              ) : (
                <Text tone="muted">{t('plan.restSub')}</Text>
              )}
              <Row style={{ marginTop: th.spacing.sm }}>
                <Chip
                  label={`${day.data.done.workout ? '✓ ' : ''}${t('plan.workoutDone')}`}
                  selected={day.data.done.workout}
                  onPress={() => day.data && void doTick('workout', !day.data.done.workout)}
                />
                <Chip
                  label={`${day.data.done.diet ? '✓ ' : ''}${t('plan.dietDone')}`}
                  selected={day.data.done.diet}
                  tone="energy"
                  onPress={() => day.data && void doTick('diet', !day.data.done.diet)}
                />
              </Row>
              {day.data.workout ? <Button label={t('plan.startWorkout')} onPress={() => router.push('/workout')} /> : null}
            </Card>
            <MealsCard diet={day.data.diet} />
          </>
        ) : null
      ) : week.isLoading ? (
        <SkeletonCard lines={4} />
      ) : week.isError ? (
        <ErrorState error={week.error} onRetry={() => void week.refetch()} compact />
      ) : week.data ? (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button label="‹" variant="secondary" size="sm" full={false} disabled={week.data.week <= 1} onPress={() => setWeekN(week.data.week - 1)} />
            <Text variant="bodyStrong">{t('plan.weekN', { n: week.data.week, total: week.data.totalWeeks })}</Text>
            <Button label="›" variant="secondary" size="sm" full={false} disabled={week.data.week >= week.data.totalWeeks} onPress={() => setWeekN(week.data.week + 1)} />
          </Row>
          <Row gap={6} style={{ justifyContent: 'space-between' }}>
            {week.data.days.map((d) => {
              const sel = d.date === selected;
              const isToday = d.date === today();
              return (
                <PressableScale
                  key={d.date}
                  onPress={() => setSelected(d.date)}
                  hapticOnPress="select"
                  accessibilityLabel={`${formatDay(d.date, i18n.language, { weekday: 'long', day: 'numeric' })}${d.isRestDay ? `, ${t('plan.rest')}` : ''}`}
                  accessibilityState={{ selected: sel }}
                  style={{
                    flex: 1,
                    minHeight: 72,
                    borderRadius: th.radii.md,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    backgroundColor: sel ? `${th.colors.accent}26` : th.colors.surface,
                    borderWidth: isToday ? 2 : 1,
                    borderColor: isToday ? th.colors.accent : th.colors.border,
                  }}
                >
                  <Text variant="caption" tone="muted">
                    {weekdayShort(d.date, i18n.language)}
                  </Text>
                  <Text variant="bodyStrong">{formatDay(d.date, i18n.language, { day: 'numeric' })}</Text>
                  <View style={{ flexDirection: 'row', gap: 3 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: d.isRestDay ? th.colors.textFaint : d.done.workout ? th.colors.success : th.colors.border }} />
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: d.done.diet ? th.colors.energy : th.colors.border }} />
                  </View>
                </PressableScale>
              );
            })}
          </Row>
          {selectedDay ? (
            <Card style={{ gap: th.spacing.sm }}>
              <Text variant="h3">{selectedDay.workout ? selectedDay.workout.focus : t('plan.rest')}</Text>
              {selectedDay.workout ? (
                selectedDay.workout.exercises.map((e, i) => <ExerciseRow key={`${e.name}-${i}`} e={e} index={i} />)
              ) : (
                <Text tone="muted">{t('plan.restSub')}</Text>
              )}
              {selectedDay.date <= today() ? (
                <Row style={{ marginTop: th.spacing.sm }}>
                  {!selectedDay.isRestDay ? (
                    <Chip
                      label={`${selectedDay.done.workout ? '✓ ' : ''}${t('plan.workoutDone')}`}
                      selected={selectedDay.done.workout}
                      onPress={() => void doTick('workout', !selectedDay.done.workout, selectedDay.date)}
                    />
                  ) : null}
                  <Chip
                    label={`${selectedDay.done.diet ? '✓ ' : ''}${t('plan.dietDone')}`}
                    selected={selectedDay.done.diet}
                    tone="energy"
                    onPress={() => void doTick('diet', !selectedDay.done.diet, selectedDay.date)}
                  />
                </Row>
              ) : null}
            </Card>
          ) : (
            <Text tone="muted" center variant="caption">
              {t('plan.weekView')}
            </Text>
          )}
        </>
      ) : null}

      <SectionTitle title={t('plan.roadmap')} />
      <Card>
        <Roadmap plan={c} currentMonth={currentMonth} />
      </Card>

      {c.safetyNotes.length ? (
        <Card style={{ gap: 4 }}>
          {c.safetyNotes.map((n) => (
            <Text key={n} variant="caption" tone="muted">
              ⚕ {n}
            </Text>
          ))}
        </Card>
      ) : null}

      <Button label={t('plan.checkAdapt')} variant="secondary" onPress={() => void runAdaptive()} loading={adaptive.isPending} />
      <Button label={t('plan.versions')} variant="secondary" onPress={() => router.push('/plan-versions')} />
      <Button label={t('plan.regenerate')} variant="ghost" onPress={() => router.push('/plan-generate')} />
    </Screen>
  );
}
