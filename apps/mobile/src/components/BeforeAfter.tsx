import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { usePhotoUrl } from '../api/hooks';
import { useTheme } from '../theme';
import { Skeleton } from './ui/States';
import { Text } from './ui/Text';

/** Drag the handle to reveal before (left) vs after (right). Photos load via short-lived signed URLs. */
export function BeforeAfter({ beforeId, afterId, height = 360 }: { beforeId: string; afterId: string; height?: number }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const before = usePhotoUrl(beforeId);
  const after = usePhotoUrl(afterId);
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const start = useSharedValue(0);

  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    setW(width);
    x.value = width / 2;
  };

  const pan = Gesture.Pan()
    .onBegin(() => {
      start.value = x.value;
    })
    .onUpdate((e) => {
      x.value = Math.max(0, Math.min(w, start.value + e.translationX));
    });

  const clip = useAnimatedStyle(() => ({ width: x.value }));
  const handle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - 22 }] }));

  if (!before.data || !after.data) return <Skeleton height={height} radius={t.radii.xl} />;

  return (
    <GestureDetector gesture={pan}>
      <View
        onLayout={onLayout}
        style={{ height, borderRadius: t.radii.xl, overflow: 'hidden', backgroundColor: t.colors.surfaceStrong }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${tr('progress.before')} / ${tr('progress.after')}`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const step = w / 10;
          x.value = Math.max(0, Math.min(w, x.value + (e.nativeEvent.actionName === 'increment' ? step : -step)));
        }}
      >
        <Image source={{ uri: after.data.url }} style={{ position: 'absolute', width: w || '100%', height }} contentFit="cover" cachePolicy="memory" />
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' }, clip]}>
          <Image source={{ uri: before.data.url }} style={{ width: w, height }} contentFit="cover" cachePolicy="memory" />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: 44, alignItems: 'center' }, handle]}>
          <View style={{ flex: 1, width: 3, backgroundColor: '#fff' }} />
          <View
            style={{ position: 'absolute', top: height / 2 - 22, width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}
          >
            <Text variant="bodyStrong" style={{ color: '#0B0F1A' }}>
              ⇆
            </Text>
          </View>
        </Animated.View>
        <View style={{ position: 'absolute', top: 12, left: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <Text variant="caption" style={{ color: '#fff' }}>
            {tr('progress.before')}
          </Text>
        </View>
        <View style={{ position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <Text variant="caption" style={{ color: '#fff' }}>
            {tr('progress.after')}
          </Text>
        </View>
      </View>
    </GestureDetector>
  );
}

/** Private photo thumbnail via signed URL. */
export function PrivatePhoto({ id, size = 96, radius }: { id: string; size?: number; radius?: number }) {
  const t = useTheme();
  const q = usePhotoUrl(id);
  if (!q.data) return <Skeleton width={size} height={size} radius={radius ?? t.radii.md} />;
  return (
    <Image
      source={{ uri: q.data.url }}
      style={{ width: size, height: size, borderRadius: radius ?? t.radii.md, backgroundColor: t.colors.surfaceStrong }}
      contentFit="cover"
      cachePolicy="memory"
      accessibilityIgnoresInvertColors
    />
  );
}
