import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe, useProfile, useSaveProfile, useUpdateMe } from '../../api/hooks';
import {
  BasicsSection,
  DietSection,
  EquipmentSection,
  GoalSection,
  HealthSection,
  draftFromProfile,
  toProfileInput,
  validateBasics,
  type DraftErrors,
  type ProfileDraft,
} from '../../components/ProfileForm';
import { Button, Card, ErrorState, Header, Input, Screen, SectionTitle, SkeletonCard, errorMessage, toast } from '../../components/ui';

export default function EditProfile() {
  const { t } = useTranslation();
  const router = useRouter();
  const me = useMe();
  const profile = useProfile();
  const save = useSaveProfile();
  const updateMe = useUpdateMe();
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<DraftErrors>({});

  useEffect(() => {
    if (profile.data && !draft) setDraft(draftFromProfile(profile.data));
  }, [profile.data, draft]);
  useEffect(() => {
    if (me.data) setName(me.data.name);
  }, [me.data]);

  const set = (patch: Partial<ProfileDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const submit = async () => {
    if (!draft) return;
    const e = validateBasics(draft);
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      if (name.trim() !== me.data?.name) await updateMe.mutateAsync({ name: name.trim() });
      await save.mutateAsync({ ...toProfileInput(draft), disclaimerAccepted: true });
      toast.success(t('common.saved'));
      router.back();
    } catch (err) {
      toast.error(errorMessage(err, t));
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('settings.profile')} />}>
      {profile.isLoading || !draft ? (
        profile.isError ? (
          <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />
        ) : (
          <>
            <SkeletonCard lines={4} />
            <SkeletonCard lines={4} />
          </>
        )
      ) : (
        <>
          <Card>
            <Input label={t('auth.name')} value={name} onChangeText={setName} maxLength={60} />
          </Card>
          <SectionTitle title={t('onboarding.basics')} />
          <BasicsSection draft={draft} set={set} errors={errors} />
          <SectionTitle title={t('onboarding.goalTitle')} />
          <GoalSection draft={draft} set={set} />
          <SectionTitle title={t('onboarding.dietTitle')} />
          <DietSection draft={draft} set={set} />
          <SectionTitle title={t('onboarding.equipTitle')} />
          <EquipmentSection draft={draft} set={set} />
          <SectionTitle title={t('onboarding.healthTitle')} />
          <HealthSection draft={draft} set={set} />
          <Button label={t('common.save')} onPress={() => void submit()} loading={save.isPending} />
        </>
      )}
    </Screen>
  );
}
