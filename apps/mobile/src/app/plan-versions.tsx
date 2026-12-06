import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { usePlanVersions } from '../api/hooks';
import { Card, Chip, ChipGroup, EmptyState, ErrorState, Header, Row, Screen, SkeletonCard, Stagger, Text } from '../components/ui';
import { formatDay } from '../lib/date';
import { useTheme } from '../theme';

/** Every plan version is kept; adaptive versions show why they changed. */
export default function PlanVersions() {
  const { t, i18n } = useTranslation();
  const th = useTheme();
  const q = usePlanVersions();
  const lang = i18n.language === 'hi' ? 'hi' : 'en';
  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('plan.versions')} />} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {q.isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data?.length ? (
        <EmptyState title={t('plan.noPlan')} />
      ) : (
        q.data.map((v, i) => (
          <Stagger key={v.id} index={i}>
            <Card style={{ gap: th.spacing.sm, borderColor: v.status === 'active' ? th.colors.accent : th.colors.border }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text variant="h3">{t('plan.versionN', { n: v.version })}</Text>
                <Row gap={6}>
                  <Chip small label={t(`enums.origin.${v.origin}`)} />
                  {v.status === 'active' ? <Chip small selected label={t('plan.active')} /> : null}
                </Row>
              </Row>
              <Text variant="caption" tone="muted">
                {formatDay(v.startDate, i18n.language)} → {formatDay(v.endDate, i18n.language)} · {formatDay(v.createdAt.slice(0, 10), i18n.language)}
              </Text>
              <View style={{ flexDirection: 'row', gap: th.spacing.lg }}>
                {v.calories ? (
                  <Text variant="label">
                    {v.calories} {t('common.kcal')}
                  </Text>
                ) : null}
                {v.workoutDaysPerWeek ? <Text variant="label">{t('plan.workoutDays', { count: v.workoutDaysPerWeek })}</Text> : null}
              </View>
              {v.reason ? <Text>{v.reason[lang]}</Text> : null}
              {v.safetyAdjustments.length ? (
                <ChipGroup>
                  {v.safetyAdjustments.map((a) => (
                    <Chip key={a} small label={t(`safety.${a}`, { defaultValue: a })} />
                  ))}
                </ChipGroup>
              ) : null}
            </Card>
          </Stagger>
        ))
      )}
    </Screen>
  );
}
