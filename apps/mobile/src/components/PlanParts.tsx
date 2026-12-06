import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Diet, Exercise, PlanContent } from '../api/types';
import { useTheme } from '../theme';
import { Card } from './ui/Card';
import { Chip } from './ui/Chip';
import { Row } from './ui/Layout';
import { Text } from './ui/Text';

export function ExerciseRow({ e, index }: { e: Exercise; index: number }) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <Row style={{ alignItems: 'flex-start', paddingVertical: th.spacing.sm }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: `${th.colors.accent}22`, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="label" tone="accent">
          {index + 1}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{e.name}</Text>
        <Text variant="caption" tone="muted">
          {t('plan.sets', { sets: e.sets, reps: e.reps })} · {t('plan.restSec', { s: e.restSec })} · {e.equipment.join(', ')}
        </Text>
        {e.notes ? (
          <Text variant="caption" tone="faint">
            {e.notes}
          </Text>
        ) : null}
      </View>
    </Row>
  );
}

export function MealsCard({ diet }: { diet: Diet }) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <Card style={{ gap: th.spacing.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="h3">{t('plan.meals')}</Text>
        <Text variant="label" tone="energy">
          {diet.calories} {t('common.kcal')} · {diet.proteinG}g {t('log.protein')}
        </Text>
      </Row>
      {diet.meals.map((m) => (
        <View key={`${m.name}-${m.time}`} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="bodyStrong">{m.name}</Text>
            <Text variant="caption" tone="faint">
              {m.time}
            </Text>
          </Row>
          {m.items.map((i) => (
            <Row key={i.food} style={{ justifyContent: 'space-between' }}>
              <Text variant="label" tone="muted" style={{ flex: 1 }}>
                {i.food} · {i.quantity}
              </Text>
              <Text variant="caption" tone="faint">
                {Math.round(i.calories)} {t('common.kcal')} · {Math.round(i.proteinG)}g
              </Text>
            </Row>
          ))}
        </View>
      ))}
      {diet.tips.length ? (
        <View style={{ gap: 4, marginTop: th.spacing.xs }}>
          <Text variant="label" tone="accent">
            {t('plan.tips')}
          </Text>
          {diet.tips.map((tip) => (
            <Text key={tip} variant="caption" tone="muted">
              • {tip}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

export function Roadmap({ plan, currentMonth }: { plan: PlanContent; currentMonth: number }) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <View style={{ gap: 0 }}>
      {plan.roadmap.map((m, i) => {
        const active = m.month === currentMonth;
        const past = m.month < currentMonth;
        const color = active ? th.colors.accent : past ? th.colors.success : th.colors.border;
        return (
          <Row key={m.month} style={{ alignItems: 'stretch' }} gap={th.spacing.md}>
            <View style={{ alignItems: 'center', width: 24 }}>
              <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: active || past ? color : 'transparent', borderWidth: 2, borderColor: color, marginTop: 4 }} />
              {i < plan.roadmap.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: th.colors.border }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: th.spacing.lg, gap: 4 }}>
              <Row>
                <Text variant="label" tone={active ? 'accent' : 'muted'}>
                  {t('plan.monthN', { n: m.month })}
                </Text>
                {active ? <Chip small label={t('plan.active')} selected /> : null}
              </Row>
              <Text variant="bodyStrong">{m.title}</Text>
              <Text variant="caption" tone="muted">
                {m.focus}
              </Text>
              {m.milestones.map((ms) => (
                <Text key={ms} variant="caption">
                  🎯 {ms}
                </Text>
              ))}
            </View>
          </Row>
        );
      })}
    </View>
  );
}
