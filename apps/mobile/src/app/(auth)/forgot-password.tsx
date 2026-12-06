import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authApi } from '../../api/hooks';
import { Button, GlassCard, Header, Input, Screen, Text, errorMessage, toast } from '../../components/ui';
import { useTheme } from '../../theme';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error(t('auth.invalidEmail'));
    setBusy(true);
    try {
      await authApi.forgot(email.trim());
      setSent(true);
    } catch (e) {
      toast.error(errorMessage(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('auth.forgotTitle')} />}>
      <GlassCard style={{ marginTop: th.spacing.xl, gap: th.spacing.md }}>
        <Text tone="muted">{sent ? t('auth.linkSent') : t('auth.forgotSub')}</Text>
        {!sent ? (
          <>
            <Input label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Button label={t('auth.sendLink')} onPress={() => void submit()} loading={busy} />
          </>
        ) : (
          <Button label={t('auth.resetTitle')} onPress={() => router.push('/reset-password')} />
        )}
      </GlassCard>
    </Screen>
  );
}
