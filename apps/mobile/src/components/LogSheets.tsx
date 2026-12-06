import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useLogSleep, useLogWeight, useProfile } from '../api/hooks';
import { useTheme } from '../theme';
import { BottomSheet } from './ui/BottomSheet';
import { Button } from './ui/Button';
import { Chip, ChipGroup } from './ui/Chip';
import { Input } from './ui/Input';
import { Stepper } from './ui/Stepper';
import { errorMessage } from './ui/States';
import { Text } from './ui/Text';
import { toast } from './ui/Toast';

function handle(e: unknown, t: (k: string) => string, onClose: () => void) {
  const msg = errorMessage(e, t);
  if ((e as { code?: string }).code === 'OFFLINE_QUEUED') {
    toast.info(msg);
    onClose();
  } else toast.error(msg);
}

export function WeightSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  const profile = useProfile();
  const log = useLogWeight();
  const [weight, setWeight] = useState<number | null>(null);
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [arm, setArm] = useState('');
  const value = weight ?? profile.data?.weightKg ?? 70;
  const opt = (s: string) => {
    const n = Number(s.replace(',', '.'));
    return s && n > 0 ? n : undefined;
  };

  const save = async () => {
    try {
      await log.mutateAsync({ weightKg: value, waistCm: opt(waist), chestCm: opt(chest), armCm: opt(arm) });
      toast.success(t('common.saved'));
      onClose();
    } catch (e) {
      handle(e, t, onClose);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('log.weighIn')}>
      <View style={{ gap: th.spacing.lg }}>
        <View style={{ alignItems: 'center' }}>
          <Stepper value={value} onChange={setWeight} step={0.1} decimals={1} min={30} max={300} suffix={t('common.kg')} label={t('log.weight')} />
        </View>
        <Text variant="label" tone="muted">
          {t('log.measurements')} ({t('common.optional')})
        </Text>
        <View style={{ flexDirection: 'row', gap: th.spacing.sm }}>
          {[
            [t('log.waist'), waist, setWaist],
            [t('log.chest'), chest, setChest],
            [t('log.arm'), arm, setArm],
          ].map(([label, v, set]) => (
            <View key={label as string} style={{ flex: 1 }}>
              <Input label={label as string} value={v as string} onChangeText={set as (s: string) => void} keyboardType="decimal-pad" suffix={t('common.cm')} maxLength={5} />
            </View>
          ))}
        </View>
        <Button label={t('log.logWeight')} onPress={() => void save()} loading={log.isPending} />
      </View>
    </BottomSheet>
  );
}

export function SleepSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  const log = useLogSleep();
  const [hours, setHours] = useState(7.5);
  const [quality, setQuality] = useState(3);
  const save = async () => {
    try {
      await log.mutateAsync({ hours, quality });
      toast.success(t('common.saved'));
      onClose();
    } catch (e) {
      handle(e, t, onClose);
    }
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('log.sleep')}>
      <View style={{ gap: th.spacing.lg, alignItems: 'stretch' }}>
        <View style={{ alignItems: 'center' }}>
          <Stepper value={hours} onChange={setHours} step={0.5} decimals={1} min={0} max={16} suffix={t('common.hours')} label={t('log.sleepHours')} />
        </View>
        <Text variant="label" tone="muted">
          {t('log.sleepQuality')}
        </Text>
        <ChipGroup>
          {[1, 2, 3, 4, 5].map((q) => (
            <Chip key={q} label={['😫', '😕', '😐', '🙂', '😴'][q - 1]} selected={quality === q} onPress={() => setQuality(q)} />
          ))}
        </ChipGroup>
        <Button label={t('common.save')} onPress={() => void save()} loading={log.isPending} />
      </View>
    </BottomSheet>
  );
}
