import { Stack } from 'expo-router';
import { useTheme } from '../../theme';

export default function SettingsLayout() {
  const t = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.bg }, animation: t.reduceMotion ? 'fade' : 'slide_from_right' }} />;
}
