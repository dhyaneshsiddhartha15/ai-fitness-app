import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authApi } from '../../api/hooks';
import { Button, GlassCard, Header, Input, Screen, errorMessage, toast } from '../../components/ui';
import { useTheme } from '../../theme';

/** Reached from the email link (fitdream://reset-password?token=...) or by pasting the code. */
export default function ResetPassword() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const [token, setToken] = useState(typeof params.token === 'string' ? params.token : '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (password.length < 8) return toast.error(t('auth.shortPassword'));
    setBusy(true);
    try {
      await authApi.reset(token.trim(), password);
      toast.success(t('auth.resetDone'));
      router.replace('/login');
    } catch (e) {
      toast.error(errorMessage(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('auth.resetTitle')} />}>
      <GlassCard style={{ marginTop: th.spacing.xl, gap: th.spacing.md }}>
        {!params.token ? <Input label={t('auth.resetToken')} value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} /> : null}
        <Input
          label={t('auth.newPassword')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          hint={t('auth.passwordHint')}
        />
        <Button label={t('common.save')} onPress={() => void submit()} loading={busy} disabled={token.length < 20} />
      </GlassCard>
    </Screen>
  );
}
