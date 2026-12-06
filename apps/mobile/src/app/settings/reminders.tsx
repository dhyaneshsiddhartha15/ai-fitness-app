import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch, View } from 'react-native';
import { useActivePlan, useReminders, useSaveReminders } from '../../api/hooks';
import type { Reminders } from '../../api/types';
import { Button, Card, Chip, ChipGroup, Divider, ErrorState, Header, Input, Row, Screen, SkeletonCard, Stepper, Text, errorMessage, toast } from '../../components/ui';
import { formatDay, toDateStr } from '../../lib/date';
import { syncReminders } from '../../lib/notifications';
import { MIN_TOUCH, useTheme } from '../../theme';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const th = useTheme();
  return (
    <Row style={{ minHeight: MIN_TOUCH + 8, justifyContent: 'space-between' }}>
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: th.colors.accentFrom, false: th.colors.border }} accessibilityLabel={label} />
    </Row>
  );
}

function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <Input label={label} value={value} onChangeText={(v) => onChange(v.replace(/[^0-9:]/g, '').slice(0, 5))} keyboardType="numbers-and-punctuation" placeholder="HH:MM" error={value && !HHMM.test(value) ? 'HH:MM' : null} />;
}

/** Reminder settings are stored on the server and scheduled locally (Hindi/English text). */
export default function RemindersScreen() {
  const { t, i18n } = useTranslation();
  const th = useTheme();
  const q = useReminders();
  const save = useSaveReminders();
  const plan = useActivePlan();
  const [r, setR] = useState<Reminders | null>(null);

  useEffect(() => {
    if (q.data && !r) setR(q.data);
  }, [q.data, r]);

  const set = (p: Partial<Reminders>) => setR((x) => (x ? { ...x, ...p } : x));
  const weekdays = Array.from({ length: 7 }, (_, i) => ({ n: i + 1, label: formatDay(toDateStr(new Date(2024, 0, 1 + i)), i18n.language, { weekday: 'short' }) }));

  const submit = async () => {
    if (!r) return;
    const times = [r.workoutTime, r.waterStart, r.waterEnd, r.weighInTime, ...r.mealTimes];
    if (times.some((x) => !HHMM.test(x))) return toast.error('HH:MM');
    try {
      const saved = await save.mutateAsync({
        enabled: r.enabled,
        workoutTime: r.workoutTime,
        mealTimes: r.mealTimes,
        waterEnabled: r.waterEnabled,
        waterIntervalMin: r.waterIntervalMin,
        waterStart: r.waterStart,
        waterEnd: r.waterEnd,
        weighInEnabled: r.weighInEnabled,
        weighInDay: r.weighInDay,
        weighInTime: r.weighInTime,
      });
      await syncReminders(saved, plan.data?.content.weekTemplate.map((d) => d.dayOfWeek) ?? []);
      toast.success(t('common.saved'));
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('settings.notifications')} />}>
      {q.isLoading || !r ? (
        q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <SkeletonCard lines={6} />
      ) : (
        <>
          <Card>
            <Toggle label={t('settings.remindersOn')} value={r.enabled} onChange={(v) => set({ enabled: v })} />
          </Card>
          {r.enabled ? (
            <>
              <Card style={{ gap: th.spacing.md }}>
                <TimeInput label={t('settings.workoutTime')} value={r.workoutTime} onChange={(v) => set({ workoutTime: v })} />
                <Divider />
                <Text variant="label" tone="muted">
                  {t('settings.mealTimes')}
                </Text>
                <Row gap={th.spacing.sm}>
                  {r.mealTimes.map((m, i) => (
                    <View key={i} style={{ flex: 1 }}>
                      <TimeInput label={`${i + 1}`} value={m} onChange={(v) => set({ mealTimes: r.mealTimes.map((x, j) => (j === i ? v : x)) })} />
                    </View>
                  ))}
                </Row>
                <Row>
                  {r.mealTimes.length < 6 ? <Chip small label="+" onPress={() => set({ mealTimes: [...r.mealTimes, '17:00'] })} /> : null}
                  {r.mealTimes.length > 1 ? <Chip small label="−" onPress={() => set({ mealTimes: r.mealTimes.slice(0, -1) })} /> : null}
                </Row>
              </Card>
              <Card style={{ gap: th.spacing.md }}>
                <Toggle label={t('settings.waterReminders')} value={r.waterEnabled} onChange={(v) => set({ waterEnabled: v })} />
                {r.waterEnabled ? (
                  <>
                    <Stepper label={t('settings.waterEvery', { n: r.waterIntervalMin })} value={r.waterIntervalMin} onChange={(v) => set({ waterIntervalMin: v })} step={30} min={30} max={240} suffix={t('common.min')} />
                    <Row gap={th.spacing.sm}>
                      <View style={{ flex: 1 }}>
                        <TimeInput label="⏰" value={r.waterStart} onChange={(v) => set({ waterStart: v })} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <TimeInput label="→" value={r.waterEnd} onChange={(v) => set({ waterEnd: v })} />
                      </View>
                    </Row>
                  </>
                ) : null}
              </Card>
              <Card style={{ gap: th.spacing.md }}>
                <Toggle label={t('settings.weighInReminder')} value={r.weighInEnabled} onChange={(v) => set({ weighInEnabled: v })} />
                {r.weighInEnabled ? (
                  <>
                    <Text variant="label" tone="muted">
                      {t('settings.weighDay')}
                    </Text>
                    <ChipGroup>
                      {weekdays.map((d) => (
                        <Chip key={d.n} small label={d.label} selected={r.weighInDay === d.n} onPress={() => set({ weighInDay: d.n })} />
                      ))}
                    </ChipGroup>
                    <TimeInput label="⏰" value={r.weighInTime} onChange={(v) => set({ weighInTime: v })} />
                  </>
                ) : null}
              </Card>
            </>
          ) : null}
          <Button label={t('common.save')} onPress={() => void submit()} loading={save.isPending} />
        </>
      )}
    </Screen>
  );
}
