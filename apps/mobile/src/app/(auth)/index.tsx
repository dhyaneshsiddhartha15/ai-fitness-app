import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Button, Chip, Row, Screen, Text } from '../../components/ui';
import { DumbbellFallback } from '../../components/three/Fallbacks';
import { Scene3D } from '../../components/three/Scene3D';
import { useSettings } from '../../store/settings';
import { useTheme } from '../../theme';

export default function Welcome() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const language = useSettings((s) => s.language);
  const setLanguage = useSettings((s) => s.setLanguage);
  const enter = (i: number) => (th.reduceMotion ? undefined : FadeInDown.delay(150 + i * 120).duration(500));

  return (
    <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ justifyContent: 'space-between' }}>
      <Row style={{ justifyContent: 'flex-end' }}>
        <Chip small label="English" selected={language === 'en'} onPress={() => setLanguage('en')} />
        <Chip small label="हिन्दी" selected={language === 'hi'} onPress={() => setLanguage('hi')} />
      </Row>
      <Scene3D scene="dumbbell" fallback={<DumbbellFallback size={260} />} style={{ height: 300 }} />
      <View style={{ gap: th.spacing.md }}>
        <Animated.View entering={enter(0)}>
          <Text variant="caption" tone="accent" weight="semi" style={{ letterSpacing: 2 }}>
            FITDREAM
          </Text>
        </Animated.View>
        <Animated.View entering={enter(1)}>
          <Text variant="hero" accessibilityRole="header">
            {t('auth.welcomeTitle')}
          </Text>
        </Animated.View>
        <Animated.View entering={enter(2)}>
          <Text tone="muted">{t('auth.welcomeSub')}</Text>
        </Animated.View>
      </View>
      <Animated.View entering={enter(3)} style={{ gap: th.spacing.md }}>
        <Button label={t('auth.getStarted')} onPress={() => router.push('/register')} />
        <Button label={t('auth.haveAccount')} variant="secondary" onPress={() => router.push('/login')} />
        <Text variant="caption" tone="faint" center>
          {t('common.notDoctor')}
        </Text>
      </Animated.View>
    </Screen>
  );
}
