import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { lookupBarcode, useAnalyzeFood, useCreateFood } from '../api/hooks';
import { MEALS, type BarcodeProduct, type FoodItem, type MealType } from '../api/types';
import { Notice } from '../components/ProfileForm';
import { LoaderFallback } from '../components/three/Fallbacks';
import { Button, Card, Chip, ChipGroup, ErrorState, Header, Input, PressableScale, Row, Screen, Stagger, Text, errorMessage, toast } from '../components/ui';
import { pickImage, type PickSource } from '../lib/image';
import { useTheme } from '../theme';

type Mode = 'photo' | 'manual' | 'barcode';
interface DraftItem {
  name: string;
  quantity: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

const blank: DraftItem = { name: '', quantity: '', calories: '', proteinG: '', carbsG: '', fatG: '' };
const n = (s: string) => {
  const v = Number(s.replace(',', '.'));
  return Number.isFinite(v) && v >= 0 ? v : 0;
};
const toDraft = (i: FoodItem): DraftItem => ({
  name: i.name,
  quantity: i.quantity,
  calories: String(Math.round(i.calories)),
  proteinG: String(Math.round(i.proteinG)),
  carbsG: String(Math.round(i.carbsG ?? 0)),
  fatG: String(Math.round(i.fatG ?? 0)),
});

function defaultMeal(): MealType {
  const h = new Date().getHours();
  return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner';
}

export default function FoodEntry() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: Mode; barcode?: string }>();
  const mode: Mode = params.mode === 'barcode' ? 'barcode' : params.mode === 'photo' ? 'photo' : 'manual';
  const analyze = useAnalyzeFood();
  const create = useCreateFood();
  const [uri, setUri] = useState<string | null>(null);
  const [photoId, setPhotoId] = useState<string | undefined>();
  const [aiNote, setAiNote] = useState('');
  const [confidence, setConfidence] = useState<string | null>(null);
  const [draftItems, setItems] = useState<DraftItem[]>(mode === 'manual' ? [blank] : []);
  const [meal, setMeal] = useState<MealType>(defaultMeal());
  const [note, setNote] = useState('');
  const [product, setProduct] = useState<BarcodeProduct | null>(null);
  const [grams, setGrams] = useState('100');
  const [lookupError, setLookupError] = useState<unknown>(null);

  // Barcode: look up Open Food Facts via the API.
  useEffect(() => {
    if (mode !== 'barcode' || !params.barcode) return;
    lookupBarcode(params.barcode)
      .then((p) => {
        setProduct(p);
        if (p.servingSizeG) setGrams(String(p.servingSizeG));
      })
      .catch(setLookupError);
  }, [mode, params.barcode]);

  // The barcode item is derived from the product and the grams eaten.
  const barcodeItems: DraftItem[] = useMemo(() => {
    if (!product) return [];
    const k = n(grams) / 100;
    return [
      {
        name: product.brand ? `${product.name} (${product.brand})` : product.name,
        quantity: `${n(grams)} g`,
        calories: String(Math.round(product.per100g.calories * k)),
        proteinG: String(Math.round(product.per100g.proteinG * k * 10) / 10),
        carbsG: String(Math.round(product.per100g.carbsG * k)),
        fatG: String(Math.round(product.per100g.fatG * k)),
      },
    ];
  }, [product, grams]);

  const items = mode === 'barcode' ? barcodeItems : draftItems;

  const takePhoto = async (source: PickSource) => {
    const u = await pickImage(source);
    if (!u) return;
    setUri(u);
    try {
      const r = await analyze.mutateAsync(u);
      setPhotoId(r.photoId);
      setAiNote(r.note);
      setConfidence(r.confidence);
      setItems(r.items.length ? r.items.map(toDraft) : [blank]);
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };

  // Open the camera once on entry (launching a native screen is an external side effect).
  const [autoOpened, setAutoOpened] = useState(false);
  if (mode === 'photo' && !autoOpened) {
    setAutoOpened(true);
    setTimeout(() => void takePhoto('camera'), 0);
  }

  const patch = (i: number, p: Partial<DraftItem>) => setItems((list) => list.map((it, j) => (j === i ? { ...it, ...p } : it)));
  const valid = items.filter((i) => i.name.trim());
  const total = valid.reduce((s, i) => ({ cal: s.cal + n(i.calories), p: s.p + n(i.proteinG) }), { cal: 0, p: 0 });

  const save = async () => {
    if (!valid.length) return;
    try {
      await create.mutateAsync({
        meal,
        source: mode,
        items: valid.map((i) => ({
          name: i.name.trim().slice(0, 80),
          quantity: (i.quantity.trim() || '1 serving').slice(0, 40),
          calories: Math.min(3000, n(i.calories)),
          proteinG: Math.min(250, n(i.proteinG)),
          carbsG: Math.min(500, n(i.carbsG)),
          fatG: Math.min(250, n(i.fatG)),
        })),
        note: [aiNote, note.trim()].filter(Boolean).join('\n').slice(0, 400),
        photoId,
        barcode: mode === 'barcode' ? params.barcode : undefined,
      });
      toast.success(t('common.saved'));
      router.back();
    } catch (e) {
      if ((e as { code?: string }).code === 'OFFLINE_QUEUED') {
        toast.info(errorMessage(e, t));
        router.back();
      } else toast.error(errorMessage(e, t));
    }
  };

  const title = mode === 'photo' ? t('log.foodPhoto') : mode === 'barcode' ? t('log.barcode') : t('log.manual');

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={title} />}>
      {mode === 'photo' ? (
        <Card padded={false} style={{ overflow: 'hidden' }}>
          {uri ? (
            <Image source={{ uri }} style={{ width: '100%', aspectRatio: 4 / 3 }} contentFit="cover" />
          ) : (
            <View style={{ padding: th.spacing.xl, gap: th.spacing.md }}>
              <Button label={t('common.camera')} onPress={() => void takePhoto('camera')} />
              <Button label={t('common.gallery')} variant="secondary" onPress={() => void takePhoto('library')} />
            </View>
          )}
        </Card>
      ) : null}

      {analyze.isPending ? (
        <View style={{ alignItems: 'center', gap: th.spacing.sm }}>
          <LoaderFallback size={100} />
          <Text tone="muted">{t('log.analyzing')}</Text>
        </View>
      ) : null}

      {mode === 'barcode' ? (
        lookupError ? (
          <>
            <ErrorState error={lookupError} />
            <Button label={t('log.manual')} variant="secondary" onPress={() => router.replace({ pathname: '/food-entry', params: { mode: 'manual' } })} />
          </>
        ) : product ? (
          <Card style={{ gap: th.spacing.md }}>
            <Row>
              {product.imageUrl ? <Image source={{ uri: product.imageUrl }} style={{ width: 56, height: 56, borderRadius: 12 }} contentFit="cover" /> : null}
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{product.name}</Text>
                <Text variant="caption" tone="muted">
                  {product.brand} · {Math.round(product.per100g.calories)} {t('common.kcal')}/100g
                </Text>
              </View>
            </Row>
            <Input label={t('log.servings')} value={grams} onChangeText={setGrams} keyboardType="decimal-pad" suffix={t('common.g')} maxLength={5} />
          </Card>
        ) : (
          <LoaderFallback size={100} />
        )
      ) : null}

      {aiNote ? (
        <Card style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="label" tone="accent">
              {t('log.aiNote')}
            </Text>
            {confidence ? <Chip small label={t('log.confidence', { c: confidence })} /> : null}
          </Row>
          <Text variant="label">{aiNote}</Text>
        </Card>
      ) : null}
      {mode === 'photo' && items.length ? <Notice text={t('log.estimateNote')} /> : null}

      {items.length ? (
        <>
          <Text variant="label" tone="muted">
            {t('log.meal')}
          </Text>
          <ChipGroup>
            {MEALS.map((m) => (
              <Chip key={m} label={t(`enums.meal.${m}`)} selected={meal === m} onPress={() => setMeal(m)} tone="energy" />
            ))}
          </ChipGroup>

          {mode !== 'barcode'
            ? items.map((it, i) => (
                <Stagger key={i} index={i}>
                  <Card style={{ gap: th.spacing.sm }}>
                    <Row>
                      <View style={{ flex: 2 }}>
                        <Input label={t('log.itemName')} value={it.name} onChangeText={(v) => patch(i, { name: v })} maxLength={80} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Input label={t('log.quantity')} value={it.quantity} onChangeText={(v) => patch(i, { quantity: v })} maxLength={40} />
                      </View>
                    </Row>
                    <Row gap={th.spacing.sm}>
                      {(
                        [
                          ['calories', t('log.calories')],
                          ['proteinG', t('log.protein')],
                          ['carbsG', t('log.carbs')],
                          ['fatG', t('log.fat')],
                        ] as const
                      ).map(([k, label]) => (
                        <View key={k} style={{ flex: 1 }}>
                          <Input label={label} value={it[k]} onChangeText={(v) => patch(i, { [k]: v })} keyboardType="decimal-pad" maxLength={5} />
                        </View>
                      ))}
                    </Row>
                    {items.length > 1 ? (
                      <PressableScale onPress={() => setItems((l) => l.filter((_, j) => j !== i))} accessibilityLabel={t('common.delete')} style={{ alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' }}>
                        <Text variant="label" tone="danger">
                          {t('common.delete')}
                        </Text>
                      </PressableScale>
                    ) : null}
                  </Card>
                </Stagger>
              ))
            : null}
          {mode !== 'barcode' && items.length < 15 ? <Button label={`+ ${t('log.addItem')}`} variant="secondary" onPress={() => setItems((l) => [...l, blank])} /> : null}

          <Input label={t('log.note')} placeholder={t('common.optional')} value={note} onChangeText={setNote} multiline maxLength={300} />
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="bodyStrong" tone="energy">
                {Math.round(total.cal)} {t('common.kcal')}
              </Text>
              <Text variant="bodyStrong" tone="accent">
                {Math.round(total.p)}g {t('log.protein')}
              </Text>
            </Row>
          </Card>
          <Button label={t('log.saveMeal')} onPress={() => void save()} loading={create.isPending} disabled={!valid.length} />
        </>
      ) : null}
    </Screen>
  );
}
