import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useGenerateSummary, useMilestones, useOverview, usePhotos, useProfile, useProteinWeek, useSummary } from '../../api/hooks';
import type { Overview, Range } from '../../api/types';
import { BeforeAfter, PrivatePhoto } from '../../components/BeforeAfter';
import { BarsChart, ChartCard, Legend, TrendChart } from '../../components/charts/Charts';
import {
  AnimatedNumber,
  Button,
  Card,
  Chip,
  ChipGroup,
  EmptyState,
  ErrorState,
  GlassCard,
  Header,
  ProgressRing,
  Row,
  Screen,
  SectionTitle,
  SkeletonCard,
  StatTile,
  Text,
  errorMessage,
  toast,
} from '../../components/ui';
import { formatDay } from '../../lib/date';
import { useTheme } from '../../theme';

/** A chart with its own Week / Month / All-time toggle. */
function RangedChart({ title, render, isEmpty }: { title: string; render: (o: Overview, r: Range) => React.ReactNode; isEmpty: (o: Overview) => boolean }) {
  const [range, setRange] = useState<Range>('week');
  const q = useOverview(range);
  return (
    <ChartCard title={title} range={range} onRange={setRange} loading={q.isLoading} empty={q.data ? isEmpty(q.data) : false}>
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} compact /> : q.data ? render(q.data, range) : null}
    </ChartCard>
  );
}

export default function ProgressTab() {
  const { t, i18n } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const week = useOverview('week');
  const protein = useProteinWeek();
  const photos = usePhotos('progress');
  const summary = useSummary();
  const genSummary = useGenerateSummary();
  const milestones = useMilestones();
  const profile = useProfile();

  const progressPhotos = photos.data ?? [];
  const oldest = progressPhotos.at(-1);
  const newest = progressPhotos[0];
  const latestAnalysis = newest?.analysis;

  const refresh = () => {
    void week.refetch();
    void protein.refetch();
    void photos.refetch();
    void summary.refetch();
    void milestones.refetch();
  };

  return (
    <Screen tabBarPadding header={<Header title={t('progress.title')} />} refreshing={week.isRefetching} onRefresh={refresh}>
      {/* Top stats */}
      {week.isLoading ? (
        <SkeletonCard lines={2} />
      ) : week.data ? (
        <Row style={{ flexWrap: 'wrap' }} gap={th.spacing.md}>
          <StatTile label={t('progress.streak')} accent="energy" value={<AnimatedNumber value={week.data.streaks.current} variant="h1" tone="energy" />} sub={t('progress.longest', { n: week.data.streaks.longest })} />
          <StatTile label={t('progress.consistency')} value={undefined}>
            <Row>
              <ProgressRing progress={week.data.workouts.consistencyPct / 100} size={56} stroke={7} accessibilityLabel={t('progress.consistency')}>
                <Text variant="caption">{week.data.workouts.consistencyPct}%</Text>
              </ProgressRing>
              <Text variant="caption" tone="muted">
                {week.data.workouts.completed}/{week.data.workouts.planned}
              </Text>
            </Row>
          </StatTile>
        </Row>
      ) : week.isError ? (
        <ErrorState error={week.error} onRetry={() => void week.refetch()} compact />
      ) : null}

      {/* Weekly protein detail */}
      <ChartCard title={t('progress.proteinWeek')} loading={protein.isLoading} empty={protein.data ? protein.data.days.every((d) => d.proteinG === 0) : false}>
        {protein.data ? (
          <>
            <BarsChart data={protein.data.days.map((d) => ({ date: d.date, value: d.proteinG }))} unit="g" target={protein.data.targetG} highlight={(p) => protein.data.days.find((d) => d.date === p.date)?.below80 ?? false} />
            <Legend
              items={[
                { color: th.colors.accentTo, label: `≥80%` },
                { color: th.colors.energy, label: t('progress.below80') },
                { color: th.colors.energy, label: `${t('log.target')} ${protein.data.targetG}g`, dashed: true },
              ]}
            />
            <Text variant="caption" tone="muted">
              {t('progress.avg')}: {protein.data.avgG}g / {protein.data.targetG}g
            </Text>
          </>
        ) : protein.isError ? (
          <ErrorState error={protein.error} onRetry={() => void protein.refetch()} compact />
        ) : null}
      </ChartCard>

      <RangedChart
        title={t('progress.weightChart')}
        isEmpty={(o) => o.weight.series.length === 0}
        render={(o) => (
          <>
            <TrendChart data={o.weight.series.map((w) => ({ date: w.date, value: w.weightKg }))} unit={t('common.kg')} floating target={profile.data?.targetWeightKg ?? undefined} color={[th.colors.accentFrom, th.colors.accentTo]} />
            {o.weight.change !== null ? (
              <Text variant="caption" tone="muted">
                {t('progress.change')}: {o.weight.change > 0 ? '+' : ''}
                {o.weight.change} {t('common.kg')}
              </Text>
            ) : null}
          </>
        )}
      />

      <RangedChart
        title={t('progress.caloriesChart')}
        isEmpty={(o) => o.nutrition.series.length === 0}
        render={(o) => (
          <>
            <BarsChart data={o.nutrition.series.map((d) => ({ date: d.date, value: d.calories }))} unit={t('common.kcal')} target={o.nutrition.target.calories} color={['#FFC07A', th.colors.energy]} />
            <Text variant="caption" tone="muted">
              {t('progress.avg')}: {o.nutrition.avgCalories} / {o.nutrition.target.calories} {t('common.kcal')}
            </Text>
          </>
        )}
      />

      <RangedChart
        title={t('progress.proteinChart')}
        isEmpty={(o) => o.nutrition.series.length === 0}
        render={(o) => (
          <TrendChart data={o.nutrition.series.map((d) => ({ date: d.date, value: d.proteinG }))} unit="g" target={o.nutrition.target.proteinG} />
        )}
      />

      <RangedChart
        title={t('progress.volumeChart')}
        isEmpty={(o) => o.workouts.volume.length === 0}
        render={(o) => <BarsChart data={o.workouts.volume.map((d) => ({ date: d.date, value: d.volumeKg }))} unit={t('common.kg')} color={[th.colors.success, '#059669']} />}
      />

      <RangedChart
        title={t('progress.waterChart')}
        isEmpty={(o) => o.water.series.length === 0}
        render={(o) => (
          <>
            <BarsChart data={o.water.series.map((d) => ({ date: d.date, value: d.ml }))} unit={t('common.ml')} target={o.water.targetMl} color={['#7DD3FC', th.colors.accentTo]} />
            <Text variant="caption" tone="muted">
              {t('progress.avg')}: {o.water.avgMl} {t('common.ml')}
            </Text>
          </>
        )}
      />

      <RangedChart
        title={t('progress.sleepChart')}
        isEmpty={(o) => o.sleep.series.length === 0}
        render={(o) => (
          <>
            <BarsChart
              data={o.sleep.series.map((d) => ({ date: d.date, value: d.hours }))}
              unit={t('common.hours')}
              target={o.sleep.targetHours}
              highlight={(p) => p.value < 6}
              color={[th.colors.accent, th.colors.accentFrom]}
            />
            <Text variant="caption" tone="muted">
              {t('progress.avg')}: {o.sleep.avgHours} {t('common.hours')}
            </Text>
          </>
        )}
      />

      {/* Progress photos */}
      <SectionTitle title={t('progress.photos')} action={{ label: t('progress.addPhoto'), onPress: () => router.push('/progress-photo') }} />
      {photos.isLoading ? (
        <SkeletonCard height={200} />
      ) : photos.isError ? (
        <ErrorState error={photos.error} onRetry={() => void photos.refetch()} compact />
      ) : progressPhotos.length === 0 ? (
        <Card>
          <EmptyState title={t('progress.noPhotos')} subtitle={t('progress.noPhotosSub')} action={{ label: t('progress.addPhoto'), onPress: () => router.push('/progress-photo') }} />
        </Card>
      ) : (
        <>
          {oldest && newest && oldest.id !== newest.id ? <BeforeAfter beforeId={oldest.id} afterId={newest.id} /> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: th.spacing.md }}>
            {[...progressPhotos].reverse().map((p) => (
              <View key={p.id} style={{ alignItems: 'center', gap: 4 }}>
                <PrivatePhoto id={p.id} size={96} />
                <Text variant="caption" tone="muted">
                  {formatDay(p.takenOn, i18n.language)}
                </Text>
              </View>
            ))}
          </ScrollView>
          {latestAnalysis ? (
            <Card style={{ gap: th.spacing.sm }}>
              <Text variant="label" tone="accent">
                {t('progress.aiFeedback')}
              </Text>
              {latestAnalysis.visibleChanges.map((c) => (
                <Text key={c} variant="label">
                  ✓ {c}
                </Text>
              ))}
              <Text>{latestAnalysis.feedback}</Text>
              <Text tone="muted" variant="caption">
                {latestAnalysis.encouragement}
              </Text>
            </Card>
          ) : null}
        </>
      )}

      {/* Weekly AI summary */}
      <SectionTitle title={t('progress.summary')} />
      <GlassCard style={{ gap: th.spacing.md }}>
        {summary.isLoading ? (
          <SkeletonCard lines={3} />
        ) : summary.data ? (
          <>
            <Text variant="caption" tone="muted">
              {formatDay(summary.data.weekStart, i18n.language)}
            </Text>
            <Text>{summary.data.text}</Text>
          </>
        ) : (
          <Text tone="muted">{t('progress.noSummary')}</Text>
        )}
        <Button
          label={t('progress.generateSummary')}
          variant="secondary"
          size="md"
          loading={genSummary.isPending}
          onPress={() => genSummary.mutate(undefined, { onError: (e) => toast.error(errorMessage(e, t)) })}
        />
      </GlassCard>

      {/* Milestones */}
      {milestones.data?.length ? (
        <>
          <SectionTitle title={t('progress.milestones')} />
          <ChipGroup>
            {milestones.data.map((m) => (
              <Chip key={m.id} label={`🏆 ${t(`enums.milestone.${m.type}`)}`} selected tone="energy" />
            ))}
          </ChipGroup>
        </>
      ) : null}
    </Screen>
  );
}
