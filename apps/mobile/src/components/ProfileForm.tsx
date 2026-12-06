import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  CONDITIONS,
  DIET_TYPES,
  EQUIPMENT,
  GENDERS,
  GOALS,
  LEVELS,
  MODES,
  type Condition,
  type Equipment,
  type ProfileInput,
} from '../api/types';
import { useTheme } from '../theme';
import { Card } from './ui/Card';
import { Chip, ChipGroup } from './ui/Chip';
import { Input } from './ui/Input';
import { Text } from './ui/Text';

export type ProfileDraft = Omit<ProfileInput, 'age' | 'heightCm' | 'weightKg' | 'targetWeightKg'> & {
  age: string;
  heightCm: string;
  weightKg: string;
  targetWeightKg: string;
};

export const emptyDraft: ProfileDraft = {
  age: '',
  gender: 'male',
  heightCm: '',
  weightKg: '',
  targetWeightKg: '',
  level: 'beginner',
  dietType: 'veg',
  conditions: [],
  injuries: '',
  goal: 'lose_fat',
  mode: 'home',
  equipment: ['bodyweight'],
  disclaimerAccepted: false,
};

const GYM_DEFAULT: Equipment[] = ['bodyweight', 'dumbbells', 'barbell', 'bench', 'cable_machine', 'leg_press', 'pullup_bar', 'treadmill'];
const SERIOUS: Condition[] = ['heart_disease', 'diabetes', 'pregnancy', 'eating_disorder'];

export function draftFromProfile(p: Omit<ProfileInput, 'disclaimerAccepted'>): ProfileDraft {
  return {
    ...emptyDraft,
    ...p,
    age: String(p.age),
    heightCm: String(p.heightCm),
    weightKg: String(p.weightKg),
    targetWeightKg: p.targetWeightKg ? String(p.targetWeightKg) : '',
    injuries: p.injuries ?? '',
    disclaimerAccepted: true,
  };
}

export type DraftErrors = Partial<Record<'age' | 'heightCm' | 'weightKg' | 'targetWeightKg', string>>;

const num = (s: string) => Number(s.replace(',', '.'));

export function validateBasics(d: ProfileDraft): DraftErrors {
  const e: DraftErrors = {};
  const age = num(d.age);
  if (!Number.isInteger(age) || age < 13 || age > 100) e.age = '13–100';
  const h = num(d.heightCm);
  if (!(h >= 100 && h <= 250)) e.heightCm = '100–250';
  const w = num(d.weightKg);
  if (!(w >= 30 && w <= 300)) e.weightKg = '30–300';
  if (d.targetWeightKg) {
    const tw = num(d.targetWeightKg);
    if (!(tw >= 30 && tw <= 300)) e.targetWeightKg = '30–300';
  }
  return e;
}

export function toProfileInput(d: ProfileDraft): ProfileInput {
  return {
    ...d,
    age: Math.round(num(d.age)),
    heightCm: num(d.heightCm),
    weightKg: num(d.weightKg),
    targetWeightKg: d.targetWeightKg ? num(d.targetWeightKg) : null,
    injuries: d.injuries?.trim() ?? '',
  };
}

interface SectionProps {
  draft: ProfileDraft;
  set: (patch: Partial<ProfileDraft>) => void;
  errors?: DraftErrors;
}

export function BasicsSection({ draft, set, errors = {} }: SectionProps) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <View style={{ gap: th.spacing.lg }}>
      <View style={{ flexDirection: 'row', gap: th.spacing.md }}>
        <View style={{ flex: 1 }}>
          <Input label={t('onboarding.age')} value={draft.age} onChangeText={(v) => set({ age: v })} keyboardType="number-pad" maxLength={3} error={errors.age} />
        </View>
        <View style={{ flex: 1 }}>
          <Input label={t('onboarding.height')} value={draft.heightCm} onChangeText={(v) => set({ heightCm: v })} keyboardType="decimal-pad" maxLength={5} error={errors.heightCm} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: th.spacing.md }}>
        <View style={{ flex: 1 }}>
          <Input label={t('onboarding.weight')} value={draft.weightKg} onChangeText={(v) => set({ weightKg: v })} keyboardType="decimal-pad" maxLength={5} error={errors.weightKg} />
        </View>
        <View style={{ flex: 1 }}>
          <Input
            label={`${t('onboarding.targetWeight')}`}
            placeholder={t('common.optional')}
            value={draft.targetWeightKg}
            onChangeText={(v) => set({ targetWeightKg: v })}
            keyboardType="decimal-pad"
            maxLength={5}
            error={errors.targetWeightKg}
          />
        </View>
      </View>
      <Text variant="label" tone="muted">
        {t('onboarding.gender')}
      </Text>
      <ChipGroup>
        {GENDERS.map((g) => (
          <Chip key={g} label={t(`enums.gender.${g}`)} selected={draft.gender === g} onPress={() => set({ gender: g })} />
        ))}
      </ChipGroup>
    </View>
  );
}

export function GoalSection({ draft, set }: SectionProps) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <View style={{ gap: th.spacing.lg }}>
      <View style={{ gap: th.spacing.sm }}>
        {GOALS.map((g) => (
          <Card
            key={g}
            onPress={() => set({ goal: g })}
            accessibilityLabel={t(`enums.goal.${g}`)}
            style={{ borderColor: draft.goal === g ? th.colors.accent : th.colors.border, borderWidth: draft.goal === g ? 2 : 1, paddingVertical: th.spacing.md }}
          >
            <Text variant="bodyStrong" tone={draft.goal === g ? 'accent' : 'default'}>
              {t(`enums.goal.${g}`)}
            </Text>
          </Card>
        ))}
      </View>
      <Text variant="label" tone="muted">
        {t('onboarding.level')}
      </Text>
      <ChipGroup>
        {LEVELS.map((l) => (
          <Chip key={l} label={t(`enums.level.${l}`)} selected={draft.level === l} onPress={() => set({ level: l })} />
        ))}
      </ChipGroup>
    </View>
  );
}

export function DietSection({ draft, set }: SectionProps) {
  const { t } = useTranslation();
  return (
    <ChipGroup>
      {DIET_TYPES.map((d) => (
        <Chip key={d} label={t(`enums.diet.${d}`)} selected={draft.dietType === d} onPress={() => set({ dietType: d })} tone="energy" />
      ))}
    </ChipGroup>
  );
}

export function HealthSection({ draft, set }: SectionProps) {
  const { t } = useTranslation();
  const th = useTheme();
  const age = Number(draft.age);
  const toggle = (c: Condition) =>
    set({ conditions: draft.conditions.includes(c) ? draft.conditions.filter((x) => x !== c) : [...draft.conditions, c] });
  const serious = draft.conditions.some((c) => SERIOUS.includes(c));
  return (
    <View style={{ gap: th.spacing.lg }}>
      <Text tone="muted">{t('onboarding.healthSub')}</Text>
      <ChipGroup>
        {CONDITIONS.map((c) => (
          <Chip key={c} label={t(`enums.condition.${c}`)} selected={draft.conditions.includes(c)} onPress={() => toggle(c)} tone={SERIOUS.includes(c) ? 'danger' : 'accent'} />
        ))}
      </ChipGroup>
      <Input label={t('onboarding.injuries')} value={draft.injuries} onChangeText={(v) => set({ injuries: v })} multiline maxLength={500} style={{ minHeight: 72, textAlignVertical: 'top' }} />
      {age > 0 && age < 18 ? <Notice text={t('onboarding.minorNote')} /> : null}
      {serious ? <Notice text={t('onboarding.doctorNote')} /> : null}
    </View>
  );
}

export function EquipmentSection({ draft, set }: SectionProps) {
  const { t } = useTranslation();
  const th = useTheme();
  const toggle = (e: Equipment) => {
    if (e === 'bodyweight') return;
    set({ equipment: draft.equipment.includes(e) ? draft.equipment.filter((x) => x !== e) : [...draft.equipment, e] });
  };
  return (
    <View style={{ gap: th.spacing.lg }}>
      <ChipGroup>
        {MODES.map((m) => (
          <Chip
            key={m}
            label={t(`enums.mode.${m}`)}
            selected={draft.mode === m}
            onPress={() => set({ mode: m, equipment: m === 'gym' ? GYM_DEFAULT : ['bodyweight'] })}
          />
        ))}
      </ChipGroup>
      <Text tone="muted">{t('onboarding.equipSub')}</Text>
      <ChipGroup>
        {EQUIPMENT.map((e) => (
          <Chip key={e} label={t(`enums.equipment.${e}`)} selected={draft.equipment.includes(e)} onPress={() => toggle(e)} />
        ))}
      </ChipGroup>
    </View>
  );
}

export function Notice({ text, tone = 'warning' }: { text: string; tone?: 'warning' | 'danger' }) {
  const th = useTheme();
  const color = tone === 'danger' ? th.colors.danger : th.colors.warning;
  return (
    <View
      accessibilityRole="alert"
      style={{ flexDirection: 'row', gap: th.spacing.md, padding: th.spacing.lg, borderRadius: th.radii.lg, backgroundColor: `${color}1F`, borderWidth: 1, borderColor: `${color}55` }}
    >
      <Text variant="bodyStrong" style={{ color }}>
        ⚕
      </Text>
      <Text variant="label" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}
