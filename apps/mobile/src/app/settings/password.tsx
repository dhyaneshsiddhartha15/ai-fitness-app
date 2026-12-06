import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authApi } from '../../api/hooks';
import { signOut } from '../../api/session';
import { Button, Card, Header, Input, Screen, errorMessage, toast } from '../../components/ui';
import { useTheme } from '../../theme';

export default function ChangePassword() {
  const { t } = useTranslation();
  const th = useTheme();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (next.length < 8) return toast.error(t('auth.shortPassword'));
    setBusy(true);
    try {
      await authApi.changePassword(current, next);
      toast.success(t('settings.passwordChanged'));
      // The server revokes every session (this one too): sign in again with the new password.
      await signOut({ remote: false });
    } catch (e) {
      toast.error(errorMessage(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('settings.changePassword')} />}>
      <Card style={{ gap: th.spacing.md }}>
        <Input label={t('auth.currentPassword')} value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
        <Input label={t('auth.newPassword')} value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" hint={t('auth.passwordHint')} maxLength={128} />
        <Button label={t('common.save')} onPress={() => void submit()} loading={busy} disabled={!current} />
      </Card>
    </Screen>
  );
}
