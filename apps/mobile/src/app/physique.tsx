import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAnalyzePhysique, usePhysique, useUploadPhoto } from '../api/hooks';
import type { PhysiqueAnalysis } from '../api/types';
import { PrivatePhoto } from '../components/BeforeAfter';
import { Notice } from '../components/ProfileForm';
import { LoaderFallback } from '../components/three/Fallbacks';
import { Button, Card, Chip, ChipGroup, GlassCard, Header, PressableScale, Row, Screen, Text, errorMessage, toast } from '../components/ui';
import { pickImage, type PickSource } from '../lib/image';
import { useTheme } from '../theme';

type Slot = 'current' | 'dream';

function PhotoSlot({ label, uri, existingId, onPick }: { label: string; uri: string | null; existingId?: string; onPick: (s: PickSource) => void }) {
  const th = useTheme();
  const { t } = useTranslation();
  const ask = () =>
    Alert.alert(label, undefined, [
      { text: t('common.camera'), onPress: () => onPick('camera') },
      { text: t('common.gallery'), onPress: () => onPick('library') },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  return (
    <PressableScale onPress={ask} accessibilityLabel={`${label}: ${t('physique.add')}`} style={{ flex: 1 }}>
      <View
        style={{
          aspectRatio: 3 / 4,
          borderRadius: th.radii.xl,
          borderWidth: 2,
          borderStyle: uri || existingId ? 'solid' : 'dashed',
          borderColor: uri || existingId ? th.colors.accent : th.colors.border,
          backgroundColor: th.colors.surface,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : existingId ? (
          <PrivatePhoto id={existingId} size={400} radius={0} />
        ) : (
          <>
            <Text variant="h1" tone="accent">
              +
            </Text>
            <Text variant="label" tone="muted">
              {t('physique.add')}
            </Text>
          </>
        )}
      </View>
      <Text variant="label" center style={{ marginTop: th.spacing.sm }}>
        {label}
      </Text>
    </PressableScale>
  );
}

export function PhysiqueResultCard({ a }: { a: PhysiqueAnalysis }) {
  const { t } = useTranslation();
  const th = useTheme();
  const r = a.result;
  return (
    <Animated.View entering={th.reduceMotion ? undefined : FadeInDown.duration(400)} style={{ gap: th.spacing.md }}>
      <GlassCard style={{ gap: th.spacing.sm }}>
        <Text variant="label" tone="accent">
          {t('physique.timeline')}
        </Text>
        <Text variant="h1">{t('physique.weeks', { min: r.timeline.minWeeks, max: r.timeline.maxWeeks })}</Text>
        <Text tone="muted">{r.encouragement}</Text>
      </GlassCard>
      <Card style={{ gap: th.spacing.sm }}>
        <Text variant="label" tone="muted">
          {t('physique.current')}
        </Text>
        <Text>{r.currentDescription}</Text>
        <Text variant="label" tone="muted" style={{ marginTop: th.spacing.sm }}>
          {t('physique.dream')}
        </Text>
        <Text>{r.dreamDescription}</Text>
      </Card>
      {r.musclesToBuild.length ? (
        <Card style={{ gap: th.spacing.sm }}>
          <Text variant="h3">{t('physique.musclesToBuild')}</Text>
          <ChipGroup>
            {r.musclesToBuild.map((m) => (
              <Chip key={m} label={m} selected small />
            ))}
          </ChipGroup>
        </Card>
      ) : null}
      {r.areasToLoseFat.length ? (
        <Card style={{ gap: th.spacing.sm }}>
          <Text variant="h3">{t('physique.areasToLose')}</Text>
          <ChipGroup>
            {r.areasToLoseFat.map((m) => (
              <Chip key={m} label={m} selected small tone="energy" />
            ))}
          </ChipGroup>
        </Card>
      ) : null}
      <Notice text={`${t('physique.genetics')}: ${r.geneticsNote}`} />
    </Animated.View>
  );
}

/**
 * Upload current + dream physique → AI analysis.
 * With ?mode=dream (from Settings) only the dream photo is replaced and the user may regenerate the plan.
 */
export default function Physique() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const replaceDream = mode === 'dream';
  const latest = usePhysique();
  const upload = useUploadPhoto();
  const analyze = useAnalyzePhysique();
  const [uris, setUris] = useState<Record<Slot, string | null>>({ current: null, dream: null });
  const [result, setResult] = useState<PhysiqueAnalysis | null>(null);
  const [busy, setBusy] = useState(false);

  const existingCurrent = replaceDream ? latest.data?.currentPhotoId : undefined;
  const canAnalyze = Boolean(uris.dream && (uris.current || existingCurrent));

  const pick = async (slot: Slot, source: PickSource) => {
    const uri = await pickImage(source);
    if (uri) setUris((u) => ({ ...u, [slot]: uri }));
  };

  const run = async () => {
    setBusy(true);
    try {
      const currentId = uris.current ? (await upload.mutateAsync({ uri: uris.current, kind: 'physique_current' })).id : existingCurrent;
      const dreamId = (await upload.mutateAsync({ uri: uris.dream as string, kind: 'physique_dream' })).id;
      if (!currentId) return;
      const a = await analyze.mutateAsync({ currentPhotoId: currentId, dreamPhotoId: dreamId });
      setResult(a);
      if (replaceDream) {
        Alert.alert(t('settings.dreamPhoto'), t('settings.regenerateAsk'), [
          { text: t('common.no'), style: 'cancel' },
          { text: t('common.yes'), onPress: () => router.replace('/plan-generate') },
        ]);
      }
    } catch (e) {
      toast.error(errorMessage(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={replaceDream ? t('settings.dreamPhoto') : t('physique.title')} />}>
      {!result ? (
        <>
          <Text tone="muted">{replaceDream ? t('settings.dreamSub') : t('physique.sub')}</Text>
          <Row gap={th.spacing.md} style={{ alignItems: 'flex-start' }}>
            <PhotoSlot label={t('physique.current')} uri={uris.current} existingId={existingCurrent} onPick={(s) => void pick('current', s)} />
            <PhotoSlot label={t('physique.dream')} uri={uris.dream} onPick={(s) => void pick('dream', s)} />
          </Row>
          <Text variant="caption" tone="faint" center>
            🔒 {t('physique.privacy')}
          </Text>
          {busy ? (
            <View style={{ alignItems: 'center', gap: th.spacing.md }}>
              <LoaderFallback size={120} />
              <Text tone="muted">{t('physique.analyzing')}</Text>
            </View>
          ) : (
            <Button label={t('physique.analyze')} onPress={() => void run()} disabled={!canAnalyze} />
          )}
          {!replaceDream ? <Button label={t('physique.skip')} variant="ghost" onPress={() => router.replace('/plan-generate')} /> : null}
        </>
      ) : (
        <>
          <Text variant="h2">{t('physique.resultTitle')}</Text>
          <PhysiqueResultCard a={result} />
          <Button label={replaceDream ? t('common.done') : t('physique.makePlan')} onPress={() => (replaceDream ? router.back() : router.replace('/plan-generate'))} />
        </>
      )}
    </Screen>
  );
}
