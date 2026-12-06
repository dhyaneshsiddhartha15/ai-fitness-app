import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import { useDeleteFood, useUpdateFood } from '../api/hooks';
import type { FoodLog } from '../api/types';
import { useTheme } from '../theme';
import { PrivatePhoto } from './BeforeAfter';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Chip } from './ui/Chip';
import { Input } from './ui/Input';
import { Row } from './ui/Layout';
import { PressableScale } from './ui/PressableScale';
import { errorMessage } from './ui/States';
import { Text } from './ui/Text';
import { toast } from './ui/Toast';

/** One logged meal: photo, items, AI note, editable note, delete. */
export function FoodLogCard({ log }: { log: FoodLog }) {
  const { t } = useTranslation();
  const th = useTheme();
  const update = useUpdateFood();
  const del = useDeleteFood();
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(log.note);
  const id = log.id ?? log._id;

  const save = async () => {
    try {
      await update.mutateAsync({ id, note: note.trim() });
      setEditing(false);
    } catch (e) {
      toast.error(errorMessage(e, t));
    }
  };
  const remove = () =>
    Alert.alert(t('common.delete'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => del.mutate(id, { onError: (e) => toast.error(errorMessage(e, t)) }) },
    ]);

  return (
    <Card style={{ gap: th.spacing.sm }}>
      <Row style={{ alignItems: 'flex-start' }}>
        {log.photoId ? <PrivatePhoto id={log.photoId} size={64} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Chip small label={t(`enums.meal.${log.meal}`)} selected />
            <Text variant="bodyStrong" tone="energy">
              {Math.round(log.calories)} {t('common.kcal')}
            </Text>
          </Row>
          <Text variant="label" numberOfLines={2}>
            {log.items.map((i) => i.name).join(', ')}
          </Text>
          <Text variant="caption" tone="muted">
            {t('log.protein')} {Math.round(log.proteinG)}g · {t('log.carbs')} {Math.round(log.carbsG)}g · {t('log.fat')} {Math.round(log.fatG)}g
          </Text>
        </View>
      </Row>
      {editing ? (
        <View style={{ gap: th.spacing.sm }}>
          <Input label={t('log.note')} value={note} onChangeText={setNote} multiline maxLength={400} />
          <Row>
            <Button label={t('common.save')} size="sm" full={false} onPress={() => void save()} loading={update.isPending} />
            <Button label={t('common.cancel')} size="sm" variant="ghost" full={false} onPress={() => setEditing(false)} />
          </Row>
        </View>
      ) : log.note ? (
        <Text variant="caption" tone="muted">
          📝 {log.note}
        </Text>
      ) : null}
      {!editing ? (
        <Row style={{ justifyContent: 'flex-end' }}>
          <PressableScale onPress={() => setEditing(true)} accessibilityLabel={t('diary.editNote')} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
            <Text variant="label" tone="accent">
              {t('diary.editNote')}
            </Text>
          </PressableScale>
          <PressableScale onPress={remove} accessibilityLabel={t('common.delete')} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
            <Text variant="label" tone="danger">
              {t('common.delete')}
            </Text>
          </PressableScale>
        </Row>
      ) : null}
    </Card>
  );
}
