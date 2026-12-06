import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authApi } from '../../api/hooks';
import { Button, GlassCard, Header, Input, Screen, errorMessage, toast } from '../../components/ui';
import { useAuth } from '../../store/auth';
import { useSettings } from '../../store/settings';
import { useTheme } from '../../theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const setTokens = useAuth((s) => s.setTokens);
  const language = useSettings((s) => s.language);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const submit = async () => {
    const next = {
      email: EMAIL_RE.test(email.trim()) ? undefined : t('auth.invalidEmail'),
      password: password.length >= 8 ? undefined : t('auth.shortPassword'),
    };
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    try {
      await setTokens(await authApi.register({ email: email.trim(), password, name: name.trim() || undefined, language }));
    } catch (e) {
      toast.error(errorMessage(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('auth.register')} />}>
      <GlassCard style={{ marginTop: th.spacing.xl, gap: th.spacing.md }}>
        <Input label={t('auth.name')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" maxLength={60} />
        <Input
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          error={errors.email}
        />
        <Input
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          hint={t('auth.passwordHint')}
          error={errors.password}
          maxLength={128}
        />
        <Button label={t('auth.register')} onPress={() => void submit()} loading={busy} />
      </GlassCard>
      <Button label={t('auth.haveAccount')} variant="ghost" onPress={() => router.replace('/login')} />
    </Screen>
  );
}
