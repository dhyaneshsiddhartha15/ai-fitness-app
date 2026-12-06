import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { useLogWorkout, useNextWeights, useTick, useToday } from '../api/hooks';
import type { Exercise, NextWeight } from '../api/types';
import { Button, Card, Chip, EmptyState, ErrorState, Header, PressableScale, Row, Screen, SkeletonCard, Stagger, Text, errorMessage, toast } from '../components/ui';
import { haptic } from '../lib/haptics';
import { MIN_TOUCH, useTheme } from '../theme';

interface SetRow {
  reps: string;
  kg: string;
}

const isBodyweight = (e: Exercise) => e.equipment.every((q) => /bodyweight|mat|bar$|pull-?up/i.test(q));

function SuggestionText({ next, target }: { next?: NextWeight; target: Exercise }) {
  const { t } = useTranslation();
  if (!next || next.reason === 'not_enough_history') return null;
  if (next.addReps > 0)
    return (
      <Text variant="caption" tone="success">
        {t('workout.addReps', { n: next.addReps })} ({target.reps + next.addReps})
      </Text>
    );
  if (next.increased)
    return (
      <Text variant="caption" tone="success">
        {t('workout.increase', { kg: next.weightKg })}
      </Text>
    );
  return (
    <Text variant="caption" tone="muted">
      {t('workout.keep', { kg: next.weightKg })}
    </Text>
  );
}

function NumBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const th = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(v.replace(/[^0-9.,]/g, ''))}
      keyboardType="decimal-pad"
      accessibilityLabel={label}
      maxLength={5}
      selectTextOnFocus
      style={[
        th.type.bodyStrong,
        { flex: 1, minHeight: MIN_TOUCH, textAlign: 'center', borderRadius: th.radii.sm, backgroundColor: th.colors.surface, color: th.colors.text, borderWidth: 1, borderColor: th.colors.border },
      ]}
    />
  );
}

function ExerciseCard({ e, next, index }: { e: Exercise; next?: NextWeight; index: number }) {
  const { t } = useTranslation();
  const th = useTheme();
  const log = useLogWorkout();
  const bw = isBodyweight(e);
  const targetReps = e.reps + (next?.addReps ?? 0);
  const startKg = bw ? 0 : next?.weightKg ?? 0;
  const [rows, setRows] = useState<SetRow[]>(() => Array.from({ length: e.sets }, () => ({ reps: String(targetReps), kg: String(startKg) })));
  const [saved, setSaved] = useState(false);
  const [result, setResult] = useState<NextWeight | null>(null);

  // When suggestions arrive after first render, prefill untouched rows.
  const nextKey = next ? `${next.weightKg}|${next.addReps}` : '';
  const [appliedKey, setAppliedKey] = useState(nextKey);
  if (next && nextKey !== appliedKey && !saved) {
    setAppliedKey(nextKey);
    setRows((r) => r.map((row) => ({ reps: String(targetReps), kg: row.kg === '0' && !bw ? String(next.weightKg) : row.kg })));
  }

  const n = (s: string) => Number(s.replace(',', '.')) || 0;
  const save = async () => {
    try {
      const r = await log.mutateAsync({
        exerciseName: e.name,
        targetReps: Math.min(30, targetReps),
        targetSets: e.sets,
        sets: rows.slice(0, 12).map((s) => ({ reps: Math.min(100, Math.round(n(s.reps))), weightKg: Math.min(500, n(s.kg)) })),
      });
      setSaved(true);
      setResult(r.next);
      haptic.success();
    } catch (err) {
      if ((err as { code?: string }).code === 'OFFLINE_QUEUED') {
        setSaved(true);
        toast.info(errorMessage(err, t));
      } else toast.error(errorMessage(err, t));
    }
  };

  return (
    <Stagger index={index}>
      <Card style={{ gap: th.spacing.sm, borderColor: saved ? th.colors.success : th.colors.border }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text variant="h3">{e.name}</Text>
            <Text variant="caption" tone="muted">
              {t('workout.target', { sets: e.sets, reps: targetReps })} · {t('plan.restSec', { s: e.restSec })}
            </Text>
          </View>
          {saved ? <Chip small selected label={`✓ ${t('workout.logged')}`} /> : null}
        </Row>
        <SuggestionText next={result ?? next} target={e} />
        <Row gap={th.spacing.sm}>
          <Text variant="caption" tone="faint" style={{ width: 52 }}>
            {' '}
          </Text>
          <Text variant="caption" tone="faint" style={{ flex: 1, textAlign: 'center' }}>
            {t('workout.reps')}
          </Text>
          <Text variant="caption" tone="faint" style={{ flex: 1, textAlign: 'center' }}>
            {bw ? t('workout.bodyweight') : t('workout.weight')}
          </Text>
        </Row>
        {rows.map((row, i) => (
          <Row key={i} gap={th.spacing.sm}>
            <Text variant="label" tone="muted" style={{ width: 52 }}>
              {t('workout.set', { n: i + 1 })}
            </Text>
            <NumBox label={`${t('workout.set', { n: i + 1 })} ${t('workout.reps')}`} value={row.reps} onChange={(v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, reps: v } : x)))} />
            <NumBox label={`${t('workout.set', { n: i + 1 })} ${t('workout.weight')}`} value={row.kg} onChange={(v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, kg: v } : x)))} />
          </Row>
        ))}
        <Row style={{ justifyContent: 'space-between' }}>
          {rows.length < 12 ? (
            <PressableScale
              onPress={() => setRows((r) => [...r, { ...(r.at(-1) ?? { reps: String(targetReps), kg: String(startKg) }) }])}
              accessibilityLabel={t('workout.addSet')}
              style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}
            >
              <Text variant="label" tone="accent">
                + {t('workout.addSet')}
              </Text>
            </PressableScale>
          ) : (
            <View />
          )}
          <Button label={t('workout.logExercise')} size="sm" full={false} onPress={() => void save()} loading={log.isPending} variant={saved ? 'secondary' : 'primary'} />
        </Row>
      </Card>
    </Stagger>
  );
}

export default function Workout() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const today = useToday();
  const tick = useTick();
  const exercises = useMemo(() => today.data?.workout?.exercises ?? [], [today.data]);
  const next = useNextWeights(exercises.map((e) => e.name));
  const byName = new Map((next.data ?? []).map((n) => [n.exercise.toLowerCase(), n]));

  const finish = async () => {
    try {
      await tick.mutateAsync({ kind: 'workout', done: true });
      toast.success(t('workout.finished'));
      router.back();
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={today.data?.workout?.focus ?? t('workout.title')} subtitle={today.data?.phase ?? undefined} />}>
      {today.isLoading ? (
        <>
          <SkeletonCard lines={5} />
          <SkeletonCard lines={5} />
        </>
      ) : today.isError ? (
        <ErrorState error={today.error} onRetry={() => void today.refetch()} />
      ) : !today.data?.workout ? (
        <EmptyState title={t('plan.rest')} subtitle={t('plan.restSub')} />
      ) : (
        <>
          {exercises.map((e, i) => (
            <ExerciseCard key={`${e.name}-${i}`} e={e} index={i} next={byName.get(e.name.toLowerCase())} />
          ))}
          <Button label={t('workout.finish')} variant="energy" onPress={() => void finish()} loading={tick.isPending} style={{ marginTop: th.spacing.md }} />
        </>
      )}
    </Screen>
  );
}
