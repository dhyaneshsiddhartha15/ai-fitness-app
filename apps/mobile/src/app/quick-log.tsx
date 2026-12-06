import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAddWater } from '../api/hooks';
import { ActionTile } from '../components/ActionTile';
import { Row, Text, toast } from '../components/ui';
import { useTheme } from '../theme';

/** The floating "+" opens this quick-log sheet. */
export default function QuickLog() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const addWater = useAddWater();
  const go = (fn: () => void) => {
    router.back();
    setTimeout(fn, 50);
  };

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Animated.View entering={th.reduceMotion ? undefined : FadeIn.duration(200)} style={[StyleSheet.absoluteFill, { backgroundColor: th.colors.overlay }]}>
        <Pressable style={{ flex: 1 }} onPress={() => router.back()} accessibilityLabel={t('common.close')} />
      </Animated.View>
      <Animated.View
        entering={th.reduceMotion ? undefined : SlideInDown.springify().damping(20)}
        accessibilityViewIsModal
        style={{
          backgroundColor: th.colors.bgElevated,
          borderTopLeftRadius: th.radii.xxl,
          borderTopRightRadius: th.radii.xxl,
          padding: th.spacing.xl,
          paddingBottom: insets.bottom + th.spacing.xl,
          gap: th.spacing.lg,
          borderWidth: 1,
          borderColor: th.colors.border,
        }}
      >
        <Text variant="h2" accessibilityRole="header">
          {t('log.quick')}
        </Text>
        <Row style={{ flexWrap: 'wrap' }} gap={th.spacing.md}>
          <ActionTile icon="📸" label={t('log.foodPhoto')} color={th.colors.energy} onPress={() => go(() => router.push({ pathname: '/food-entry', params: { mode: 'photo' } }))} />
          <ActionTile icon="▦" label={t('log.barcode')} onPress={() => go(() => router.push('/barcode'))} />
          <ActionTile
            icon="💧"
            label={t('log.waterAdd', { ml: 250 })}
            color={th.colors.accentTo}
            onPress={() => {
              addWater.mutate(250);
              toast.success(t('log.waterAdd', { ml: 250 }));
              router.back();
            }}
          />
          <ActionTile icon="🏋️" label={t('log.workout')} color={th.colors.success} onPress={() => go(() => router.push('/workout'))} />
          <ActionTile icon="⚖️" label={t('log.weight')} onPress={() => go(() => router.navigate({ pathname: '/log', params: { sheet: 'weight' } }))} />
          <ActionTile icon="🌙" label={t('log.sleep')} onPress={() => go(() => router.navigate({ pathname: '/log', params: { sheet: 'sleep' } }))} />
        </Row>
      </Animated.View>
    </View>
  );
}
