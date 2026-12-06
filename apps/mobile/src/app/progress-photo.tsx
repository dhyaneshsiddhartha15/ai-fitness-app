import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import { ApiError } from '../api/client';
import { useAddProgress, usePhotos } from '../api/hooks';
import type { ProgressComparison } from '../api/types';
import { BeforeAfter } from '../components/BeforeAfter';
import { LoaderFallback } from '../components/three/Fallbacks';
import { Button, Card, Header, Screen, Text, errorMessage, toast } from '../components/ui';
import { pickImage, type PickSource } from '../lib/image';
import { useTheme } from '../theme';

export default function ProgressPhoto() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const add = useAddProgress();
  const photos = usePhotos('progress');
  const [uri, setUri] = useState<string | null>(null);
  const [result, setResult] = useState<{ id: string; comparison: ProgressComparison | null } | null>(null);
  // Snapshot the latest photo before uploading (the list refetches after a successful upload).
  const prevRef = useRef<string | null>(null);
  if (prevRef.current === null && photos.data && !result) prevRef.current = photos.data[0]?.id ?? '';
  const previousId = prevRef.current || null;

  const submit = async (u: string, force = false) => {
    try {
      const r = await add.mutateAsync({ uri: u, force });
      setResult({ id: r.photo.id, comparison: r.comparison });
      toast.success(t('common.saved'));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PROGRESS_TOO_SOON') {
        Alert.alert(t('progress.addPhoto'), t('progress.tooSoon'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.continue'), onPress: () => void submit(u, true) },
        ]);
      } else toast.error(errorMessage(e, t));
    }
  };

  const pick = async (s: PickSource) => {
    const u = await pickImage(s);
    if (u) setUri(u);
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('progress.addPhoto')} />}>
      <Text tone="muted">{t('progress.noPhotosSub')}</Text>
      {result ? (
        <>
          {previousId && previousId !== result.id ? <BeforeAfter beforeId={previousId} afterId={result.id} /> : null}
          {result.comparison ? (
            <Card style={{ gap: th.spacing.sm }}>
              <Text variant="label" tone="accent">
                {t('progress.aiFeedback')}
              </Text>
              {result.comparison.visibleChanges.map((c) => (
                <Text key={c} variant="label">
                  ✓ {c}
                </Text>
              ))}
              <Text>{result.comparison.feedback}</Text>
              {result.comparison.suggestions.map((s) => (
                <Text key={s} variant="caption" tone="muted">
                  • {s}
                </Text>
              ))}
              <Text variant="caption" tone="accent">
                {result.comparison.encouragement}
              </Text>
            </Card>
          ) : null}
          <Button label={t('common.done')} onPress={() => router.back()} />
        </>
      ) : (
        <>
          <Card padded={false} style={{ overflow: 'hidden' }}>
            {uri ? (
              <Image source={{ uri }} style={{ width: '100%', aspectRatio: 3 / 4 }} contentFit="cover" />
            ) : (
              <View style={{ padding: th.spacing.xl, gap: th.spacing.md }}>
                <Button label={t('common.camera')} onPress={() => void pick('camera')} />
                <Button label={t('common.gallery')} variant="secondary" onPress={() => void pick('library')} />
              </View>
            )}
          </Card>
          {add.isPending ? (
            <View style={{ alignItems: 'center' }}>
              <LoaderFallback size={100} />
            </View>
          ) : uri ? (
            <Button label={t('common.save')} onPress={() => void submit(uri)} />
          ) : null}
          <Text variant="caption" tone="faint" center>
            🔒 {t('physique.privacy')}
          </Text>
        </>
      )}
    </Screen>
  );
}
