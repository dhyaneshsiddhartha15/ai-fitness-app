import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { authApi } from '../../api/hooks';
import { Button, GlassCard, Header, Input, PressableScale, Screen, Text, errorMessage, toast } from '../../components/ui';
import { useAuth } from '../../store/auth';
import { useTheme } from '../../theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const setTokens = useAuth((s) => s.setTokens);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const pwRef = useRef<TextInputInstance>(null);

  const submit = async (e = email, p = password) => {
    const next = { email: EMAIL_RE.test(e.trim()) ? undefined : t('auth.invalidEmail'), password: p ? undefined : t('auth.shortPassword') };
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    try {
      await setTokens(await authApi.login(e.trim(), p));
    } catch (err) {
      toast.error(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('auth.login')} />}>
      <GlassCard style={{ marginTop: th.spacing.xl }}>
        <Input
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => pwRef.current?.focus()}
          error={errors.email}
        />
        <Input
          ref={pwRef}
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          error={errors.password}
          style={{ marginTop: th.spacing.md }}
        />
        <PressableScale onPress={() => router.push('/forgot-password')} style={{ alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' }} accessibilityLabel={t('auth.forgot')}>
          <Text variant="label" tone="accent">
            {t('auth.forgot')}
          </Text>
        </PressableScale>
        <Button label={t('auth.login')} onPress={() => void submit()} loading={busy} />
      </GlassCard>
      {__DEV__ ? (
        <Button
          label={t('auth.demo')}
          variant="ghost"
          onPress={() => {
            setEmail('demo@fitdream.app');
            setPassword('Demo@1234');
            void submit('demo@fitdream.app', 'Demo@1234');
          }}
        />
      ) : null}
      <Button label={t('auth.noAccount')} variant="ghost" onPress={() => router.replace('/register')} />
    </Screen>
  );
}
