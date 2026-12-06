import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSaveProfile } from '../api/hooks';
import {
  BasicsSection,
  DietSection,
  EquipmentSection,
  GoalSection,
  HealthSection,
  emptyDraft,
  toProfileInput,
  validateBasics,
  type DraftErrors,
  type ProfileDraft,
} from '../components/ProfileForm';
import { BackButton, Button, Card, PressableScale, Row, Screen, Text, errorMessage, toast } from '../components/ui';
import { signOut } from '../api/session';
import { useSession } from '../store/session';
import { useTheme } from '../theme';

const STEPS = ['basics', 'goal', 'diet', 'health', 'equipment', 'disclaimer'] as const;

export default function Onboarding() {
  const { t } = useTranslation();
  const th = useTheme();
  const save = useSaveProfile();
  const setStartSetup = useSession((s) => s.setStartSetup);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [errors, setErrors] = useState<DraftErrors>({});
  const set = (patch: Partial<ProfileDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const key = STEPS[step];

  const progress = useAnimatedStyle(() => ({ width: withTiming(`${((step + 1) / STEPS.length) * 100}%`, { duration: th.reduceMotion ? 0 : 300 }) }), [step]);

  const titles: Record<(typeof STEPS)[number], string> = {
    basics: t('onboarding.basics'),
    goal: t('onboarding.goalTitle'),
    diet: t('onboarding.dietTitle'),
    health: t('onboarding.healthTitle'),
    equipment: t('onboarding.equipTitle'),
    disclaimer: t('onboarding.disclaimerTitle'),
  };

  const next = async () => {
    if (key === 'basics') {
      const e = validateBasics(draft);
      setErrors(e);
      if (Object.keys(e).length) return;
    }
    if (step < STEPS.length - 1) return setStep(step + 1);
    try {
      setStartSetup(true);
      await save.mutateAsync(toProfileInput(draft));
    } catch (e) {
      setStartSetup(false);
      toast.error(errorMessage(e, t));
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={
        <View style={{ gap: th.spacing.md }}>
          <Row>
            {step > 0 ? <BackButton onPress={() => setStep(step - 1)} /> : <BackButton onPress={() => void signOut()} />}
            <Text variant="label" tone="muted" style={{ flex: 1 }}>
              {t('onboarding.step', { n: step + 1, total: STEPS.length })}
            </Text>
          </Row>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: th.colors.surface, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: STEPS.length, now: step + 1 }}>
            <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: th.colors.accent }, progress]} />
          </View>
          <Text variant="h1" accessibilityRole="header">
            {titles[key]}
          </Text>
        </View>
      }
    >
      <Animated.View key={key} entering={th.reduceMotion ? undefined : FadeInRight.duration(260)} exiting={th.reduceMotion ? undefined : FadeOutLeft.duration(160)}>
        {key === 'basics' && <BasicsSection draft={draft} set={set} errors={errors} />}
        {key === 'goal' && <GoalSection draft={draft} set={set} />}
        {key === 'diet' && <DietSection draft={draft} set={set} />}
        {key === 'health' && <HealthSection draft={draft} set={set} />}
        {key === 'equipment' && <EquipmentSection draft={draft} set={set} />}
        {key === 'disclaimer' && (
          <Card style={{ gap: th.spacing.lg }}>
            <Text>{t('onboarding.disclaimer')}</Text>
            <PressableScale
              onPress={() => set({ disclaimerAccepted: !draft.disclaimerAccepted })}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: draft.disclaimerAccepted }}
              accessibilityLabel={t('onboarding.accept')}
              hapticOnPress="select"
            >
              <Row style={{ minHeight: 44 }}>
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderColor: th.colors.accent,
                    backgroundColor: draft.disclaimerAccepted ? th.colors.accent : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {draft.disclaimerAccepted ? (
                    <Text variant="label" tone="onAccent">
                      ✓
                    </Text>
                  ) : null}
                </View>
                <Text variant="bodyStrong" style={{ flex: 1 }}>
                  {t('onboarding.accept')}
                </Text>
              </Row>
            </PressableScale>
          </Card>
        )}
      </Animated.View>
      <Button
        label={key === 'disclaimer' ? t('onboarding.finish') : t('common.next')}
        onPress={() => void next()}
        loading={save.isPending}
        disabled={key === 'disclaimer' && !draft.disclaimerAccepted}
        style={{ marginTop: th.spacing.lg }}
      />
    </Screen>
  );
}
