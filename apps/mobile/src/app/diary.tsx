import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useDiary, useFoodDay } from '../api/hooks';
import { FoodLogCard } from '../components/FoodLogCard';
import { Button, Card, EmptyState, ErrorState, GlassCard, Header, PressableScale, Row, Screen, SectionTitle, SkeletonCard, Stagger, Text } from '../components/ui';
import { formatDay, monthGrid, parseDate, toDateStr, today } from '../lib/date';
import { useTheme } from '../theme';

/** Calendar + day-by-day food diary with totals vs target and weekly protein average. */
export default function Diary() {
  const { t, i18n } = useTranslation();
  const th = useTheme();
  const [selected, setSelected] = useState(today());
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const cells = useMemo(() => monthGrid(cursor.y, cursor.m), [cursor]);
  const from = toDateStr(new Date(cursor.y, cursor.m, 1));
  const to = toDateStr(new Date(cursor.y, cursor.m + 1, 0));
  const diary = useDiary(from, to);
  const day = useFoodDay(selected);
  const byDate = new Map((diary.data?.days ?? []).map((d) => [d.date, d]));
  const target = diary.data?.target;
  // Weekly protein average is relative to today (independent of the month shown).
  const week = useDiary(toDateStr(new Date(Date.now() - 6 * 86400000)), today());

  const weekdays = Array.from({ length: 7 }, (_, i) => formatDay(toDateStr(new Date(2024, 0, 1 + i)), i18n.language, { weekday: 'narrow' }));
  const monthLabel = parseDate(from).toLocaleDateString(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long', year: 'numeric' });
  const shift = (n: number) => setCursor((c) => ({ y: c.m + n < 0 ? c.y - 1 : c.m + n > 11 ? c.y + 1 : c.y, m: (c.m + n + 12) % 12 }));

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('diary.title')} />} refreshing={diary.isRefetching} onRefresh={() => void diary.refetch()}>
      {week.data ? (
        <GlassCard>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Text variant="caption" tone="muted">
                {t('diary.avgProtein')}
              </Text>
              <Text variant="h1" tone="accent">
                {week.data.avgProteinWeek}g
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text variant="caption" tone="muted">
                {t('diary.vsTarget')}
              </Text>
              <Text variant="h3">{week.data.target.proteinG}g</Text>
              <Text variant="caption" tone="faint">
                {t('diary.loggedDays', { n: week.data.loggedDaysWeek })}
              </Text>
            </View>
          </Row>
        </GlassCard>
      ) : null}

      <Card style={{ gap: th.spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Button label="‹" variant="secondary" size="sm" full={false} onPress={() => shift(-1)} />
          <Text variant="h3">{monthLabel}</Text>
          <Button label="›" variant="secondary" size="sm" full={false} onPress={() => shift(1)} disabled={to >= today()} />
        </Row>
        <View style={{ flexDirection: 'row' }}>
          {weekdays.map((w, i) => (
            <Text key={i} variant="caption" tone="faint" style={{ flex: 1, textAlign: 'center' }}>
              {w}
            </Text>
          ))}
        </View>
        {diary.isLoading ? (
          <SkeletonCard height={220} />
        ) : diary.isError ? (
          <ErrorState error={diary.error} onRetry={() => void diary.refetch()} compact />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((d, i) => {
              if (!d) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 52 }} />;
              const info = byDate.get(d);
              const pct = info && target ? info.calories / target.calories : 0;
              const sel = d === selected;
              const future = d > today();
              const dotColor = !info ? 'transparent' : pct > 1.15 ? th.colors.warning : pct >= 0.8 ? th.colors.success : th.colors.accentTo;
              return (
                <PressableScale
                  key={d}
                  disabled={future}
                  onPress={() => setSelected(d)}
                  hapticOnPress="select"
                  accessibilityLabel={`${formatDay(d, i18n.language, { day: 'numeric', month: 'long' })}${info ? `, ${info.calories} kcal, ${info.proteinG} g` : ''}`}
                  accessibilityState={{ selected: sel, disabled: future }}
                  style={{ width: `${100 / 7}%`, height: 52, alignItems: 'center', justifyContent: 'center', opacity: future ? 0.3 : 1 }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 44,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: sel ? th.colors.accentFrom : 'transparent',
                      borderWidth: d === today() && !sel ? 1.5 : 0,
                      borderColor: th.colors.accent,
                    }}
                  >
                    <Text variant="label" tone={sel ? 'onAccent' : 'default'}>
                      {Number(d.slice(8))}
                    </Text>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dotColor, marginTop: 2 }} />
                  </View>
                </PressableScale>
              );
            })}
          </View>
        )}
      </Card>

      <SectionTitle title={formatDay(selected, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })} />
      {day.data ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Text variant="caption" tone="muted">
                {t('log.calories')}
              </Text>
              <Text variant="h3">
                {Math.round(day.data.totals.calories)} <Text variant="caption" tone="faint">/ {day.data.target.calories}</Text>
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text variant="caption" tone="muted">
                {t('log.protein')}
              </Text>
              <Text variant="h3" tone={day.data.totals.proteinG < day.data.target.proteinG * 0.8 ? 'energy' : 'accent'}>
                {Math.round(day.data.totals.proteinG)}g <Text variant="caption" tone="faint">/ {day.data.target.proteinG}g</Text>
              </Text>
            </View>
          </Row>
        </Card>
      ) : null}
      {day.isLoading ? (
        <SkeletonCard />
      ) : day.isError ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} compact />
      ) : !day.data?.logs.length ? (
        <EmptyState title={t('diary.noMeals')} />
      ) : (
        day.data.logs.map((l, i) => (
          <Stagger key={l.id ?? l._id} index={i}>
            <FoodLogCard log={l} />
          </Stagger>
        ))
      )}
    </Screen>
  );
}
