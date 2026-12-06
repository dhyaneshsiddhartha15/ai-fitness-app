import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { focusManager, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { addNetworkStateListener } from 'expo-network';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { flushQueue } from '../api/client';
import { queryClient, signOut } from '../api/session';
import { useMe } from '../api/hooks';
import { ReminderSync } from '../components/ReminderSync';
import { Button, ErrorState, Screen, ToastHost } from '../components/ui';
import i18n from '../i18n';
import { useAuth } from '../store/auth';
import { ThemeProvider, useTheme } from '../theme';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);


// Refetch on app foreground; pause queries while offline; flush the offline logging queue on reconnect.
AppState.addEventListener('change', (s) => {
  if (Platform.OS !== 'web') focusManager.setFocused(s === 'active');
  if (s === 'active') void flushQueue();
});
onlineManager.setEventListener((setOnline) => {
  const sub = addNetworkStateListener((st) => {
    const online = st.isConnected !== false && st.isInternetReachable !== false;
    setOnline(online);
    if (online)
      void flushQueue().then(async (n) => {
        if (n > 0) await queryClient.invalidateQueries();
      });
  });
  return () => sub.remove();
});

function RootNavigator() {
  const t = useTheme();
  const status = useAuth((s) => s.status);
  const signedIn = status === 'signedIn';
  const me = useMe(signedIn);
  const onboarded = Boolean(me.data?.onboardingComplete);
  const ready = status !== 'loading' && (!signedIn || me.isFetched);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;
  if (signedIn && me.isError && !me.data) {
    return (
      <Screen scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState error={me.error} onRetry={() => void me.refetch()} />
        <Button label={i18n.t('settings.logout')} variant="ghost" onPress={() => void signOut()} />
      </Screen>
    );
  }

  return (
    <>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.bg }, animation: t.reduceMotion ? 'fade' : 'default' }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="physique" />
          <Stack.Screen name="plan-generate" options={{ gestureEnabled: false }} />
          <Stack.Screen name="quick-log" options={{ presentation: 'transparentModal', animation: 'fade' }} />
          <Stack.Screen name="food-entry" />
          <Stack.Screen name="barcode" />
          <Stack.Screen name="workout" />
          <Stack.Screen name="diary" />
          <Stack.Screen name="progress-photo" />
          <Stack.Screen name="plan-versions" />
          <Stack.Screen name="milestone" options={{ presentation: 'transparentModal', animation: 'fade' }} />
          <Stack.Screen name="settings" />
        </Stack.Protected>
      </Stack>
      {signedIn && onboarded ? <ReminderSync /> : null}
      <ToastHost />
    </>
  );
}

export default function RootLayout() {
  const hydrate = useAuth((s) => s.hydrate);
  const [fontsLoaded, fontError] = useFonts({
    Outfit_700Bold,
    Outfit_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    NotoSansDevanagari_400Regular,
    NotoSansDevanagari_500Medium,
    NotoSansDevanagari_600SemiBold,
    NotoSansDevanagari_700Bold,
  });

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // If fonts fail we still render with system fonts rather than block the app.
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <RootNavigator />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
