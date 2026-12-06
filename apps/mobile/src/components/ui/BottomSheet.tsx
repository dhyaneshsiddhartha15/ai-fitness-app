import { useEffect, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { Text } from './Text';

interface Props {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

/** Modal bottom sheet with drag-to-dismiss. */
export function BottomSheet({ visible, onClose, title, children }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(600);

  useEffect(() => {
    if (visible) y.value = t.reduceMotion ? 0 : withSpring(0, { damping: 22, stiffness: 220 });
    else y.value = 600;
  }, [visible, t.reduceMotion, y]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      y.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        y.value = withTiming(600, { duration: 180 }, () => runOnJS(onClose)());
      } else y.value = withSpring(0, { damping: 22 });
    });

  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlay }]} onPress={onClose} accessibilityLabel="Close" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
          <Animated.View
            style={[
              {
                backgroundColor: t.colors.bgElevated,
                borderTopLeftRadius: t.radii.xxl,
                borderTopRightRadius: t.radii.xxl,
                paddingHorizontal: t.spacing.xl,
                paddingBottom: insets.bottom + t.spacing.lg,
                maxHeight: '90%',
                borderWidth: 1,
                borderColor: t.colors.border,
              },
              sheet,
            ]}
            accessibilityViewIsModal
          >
            <GestureDetector gesture={pan}>
              <View style={{ alignItems: 'center', paddingVertical: t.spacing.md }}>
                <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: t.colors.border }} />
              </View>
            </GestureDetector>
            {title ? (
              <Text variant="h2" style={{ marginBottom: t.spacing.lg }} accessibilityRole="header">
                {title}
              </Text>
            ) : null}
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
