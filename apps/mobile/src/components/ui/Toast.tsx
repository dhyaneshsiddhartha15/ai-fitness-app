import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { haptic } from '../../lib/haptics';
import { useTheme } from '../../theme';
import { Text } from './Text';

type Kind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  kind: Kind;
}

const useToastStore = create<{ items: ToastItem[]; push: (m: string, k: Kind) => void; drop: (id: number) => void }>((set) => ({
  items: [],
  push: (message, kind) => set((s) => ({ items: [...s.items.slice(-2), { id: Date.now() + Math.random(), message, kind }] })),
  drop: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

export const toast = {
  success: (m: string) => {
    haptic.success();
    useToastStore.getState().push(m, 'success');
  },
  error: (m: string) => {
    haptic.error();
    useToastStore.getState().push(m, 'error');
  },
  info: (m: string) => useToastStore.getState().push(m, 'info'),
};

function ToastRow({ item }: { item: ToastItem }) {
  const t = useTheme();
  const drop = useToastStore((s) => s.drop);
  useEffect(() => {
    const id = setTimeout(() => drop(item.id), 3200);
    return () => clearTimeout(id);
  }, [item.id, drop]);
  const color = item.kind === 'success' ? t.colors.success : item.kind === 'error' ? t.colors.danger : t.colors.accent;
  return (
    <Animated.View
      entering={t.reduceMotion ? undefined : FadeInUp.springify().damping(18)}
      exiting={t.reduceMotion ? undefined : FadeOutUp.duration(200)}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing.md,
          backgroundColor: t.colors.surfaceStrong,
          borderRadius: t.radii.lg,
          paddingVertical: t.spacing.md,
          paddingHorizontal: t.spacing.lg,
          borderWidth: 1,
          borderColor: t.colors.border,
        },
        t.shadow.float,
      ]}
    >
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text variant="label" style={{ flex: 1 }}>
        {item.message}
      </Text>
    </Animated.View>
  );
}

export function ToastHost() {
  const items = useToastStore((s) => s.items);
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, gap: 8, zIndex: 1000 }}>
      {items.map((i) => (
        <ToastRow key={i.id} item={i} />
      ))}
    </View>
  );
}
