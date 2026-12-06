import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClearCoach, useCoach, useSendCoach } from '../../api/hooks';
import type { CoachMessage } from '../../api/types';
import { Backdrop, Chip, ChipGroup, EmptyState, ErrorState, Header, PressableScale, SkeletonCard, Text, errorMessage, toast } from '../../components/ui';
import { MIN_TOUCH, useTheme } from '../../theme';

function Bubble({ m }: { m: CoachMessage }) {
  const th = useTheme();
  const mine = m.role === 'user';
  return (
    <Animated.View
      entering={th.reduceMotion ? undefined : FadeInUp.duration(250)}
      style={{
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: '84%',
        paddingVertical: th.spacing.md,
        paddingHorizontal: th.spacing.lg,
        borderRadius: th.radii.lg,
        borderBottomRightRadius: mine ? 6 : th.radii.lg,
        borderBottomLeftRadius: mine ? th.radii.lg : 6,
        backgroundColor: mine ? th.colors.accentFrom : th.colors.bgElevated,
        borderWidth: mine ? 0 : 1,
        borderColor: th.colors.border,
      }}
    >
      <Text tone={mine ? 'onAccent' : 'default'} selectable>
        {m.content}
      </Text>
    </Animated.View>
  );
}

function Typing() {
  const th = useTheme();
  const { t } = useTranslation();
  const o = useSharedValue(0.3);
  useEffect(() => {
    if (!th.reduceMotion) o.value = withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0.3, { duration: 500 })), -1);
  }, [o, th.reduceMotion]);
  const s = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[{ alignSelf: 'flex-start', padding: th.spacing.md }, s]} accessibilityLiveRegion="polite">
      <Text variant="caption" tone="muted">
        {t('coach.thinking')}
      </Text>
    </Animated.View>
  );
}

export default function CoachTab() {
  const { t } = useTranslation();
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const q = useCoach();
  const send = useSendCoach();
  const clear = useClearCoach();
  const [text, setText] = useState('');
  const list = useRef<FlatList<CoachMessage>>(null);
  const messages = q.data ?? [];

  const submit = (content = text) => {
    const c = content.trim().slice(0, 1000);
    if (!c || send.isPending) return;
    setText('');
    send.mutate(c, {
      onError: (e) => {
        setText(c);
        toast.error(errorMessage(e, t));
      },
    });
  };

  useEffect(() => {
    if (messages.length) setTimeout(() => list.current?.scrollToEnd({ animated: !th.reduceMotion }), 60);
  }, [messages.length, th.reduceMotion]);

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingTop: insets.top + th.spacing.sm, paddingHorizontal: th.spacing.xl }}>
          <Header
            title={t('coach.title')}
            subtitle={t('coach.sub')}
            right={
              messages.length ? (
                <PressableScale
                  onPress={() =>
                    Alert.alert(t('coach.clear'), undefined, [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: t('coach.clear'), style: 'destructive', onPress: () => clear.mutate() },
                    ])
                  }
                  accessibilityLabel={t('coach.clear')}
                  style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}
                >
                  <Text variant="label" tone="muted">
                    {t('coach.clear')}
                  </Text>
                </PressableScale>
              ) : undefined
            }
          />
        </View>
        {q.isLoading ? (
          <View style={{ padding: th.spacing.xl, gap: th.spacing.md }}>
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </View>
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => <Bubble m={item} />}
            contentContainerStyle={{ padding: th.spacing.xl, gap: th.spacing.md, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={{ flex: 1, justifyContent: 'center', gap: th.spacing.lg }}>
                <EmptyState title={t('coach.empty')} subtitle={t('common.notDoctor')} />
                <ChipGroup>
                  {(t('coach.suggestions', { returnObjects: true }) as string[]).map((s) => (
                    <Chip key={s} label={s} onPress={() => submit(s)} />
                  ))}
                </ChipGroup>
              </View>
            }
            ListFooterComponent={send.isPending ? <Typing /> : undefined}
          />
        )}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: th.spacing.sm,
            paddingHorizontal: th.spacing.lg,
            paddingTop: th.spacing.sm,
            paddingBottom: Platform.OS === 'ios' ? 110 : 104,
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('coach.placeholder')}
            placeholderTextColor={th.colors.textFaint}
            multiline
            maxLength={1000}
            accessibilityLabel={t('coach.placeholder')}
            style={[
              th.type.body,
              {
                flex: 1,
                minHeight: 48,
                maxHeight: 120,
                paddingHorizontal: th.spacing.lg,
                paddingTop: 12,
                paddingBottom: 12,
                borderRadius: th.radii.lg,
                backgroundColor: th.colors.bgElevated,
                borderWidth: 1,
                borderColor: th.colors.border,
                color: th.colors.text,
              },
            ]}
          />
          <PressableScale
            onPress={() => submit()}
            disabled={!text.trim() || send.isPending}
            accessibilityLabel={t('coach.send')}
            hapticOnPress="press"
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: text.trim() ? th.colors.accentFrom : th.colors.surface, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text variant="h3" tone={text.trim() ? 'onAccent' : 'faint'}>
              ↑
            </Text>
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
