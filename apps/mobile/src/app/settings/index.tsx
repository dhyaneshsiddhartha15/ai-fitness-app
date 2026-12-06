import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, Switch, View } from 'react-native';
import { accountApi, useMe, useUpdateMe } from '../../api/hooks';
import { signOut } from '../../api/session';
import {
  BottomSheet,
  Button,
  Card,
  Divider,
  Header,
  Input,
  PressableScale,
  Row,
  Screen,
  SectionTitle,
  Segmented,
  Text,
  errorMessage,
  toast,
} from '../../components/ui';
import { useSettings, type Language, type ThemeMode } from '../../store/settings';
import { MIN_TOUCH, useTheme } from '../../theme';

function NavRow({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  const th = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} scaleTo={0.99} style={{ minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="bodyStrong" tone={danger ? 'danger' : 'default'}>
        {label}
      </Text>
      <Text tone="faint">›</Text>
    </PressableScale>
  );
}

function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const th = useTheme();
  return (
    <Row style={{ minHeight: MIN_TOUCH + 8, justifyContent: 'space-between' }}>
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: th.colors.accentFrom, false: th.colors.border }} accessibilityLabel={label} />
    </Row>
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const me = useMe();
  const updateMe = useUpdateMe();
  const s = useSettings();
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  const setLanguage = (l: Language) => {
    s.setLanguage(l);
    updateMe.mutate({ language: l }); // server-side language for AI responses
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await accountApi.export();
      const json = JSON.stringify(data, null, 2);
      if (await Sharing.isAvailableAsync()) {
        const file = new File(Paths.cache, `fitdream-export-${Date.now()}.json`);
        await file.write(json);
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: t('settings.export') });
        file.delete();
      } else {
        await Share.share({ message: json });
      }
      toast.success(t('settings.exportDone'));
    } catch (e) {
      toast.error(errorMessage(e, t));
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await accountApi.delete();
      await signOut({ remote: false });
    } catch (e) {
      toast.error(errorMessage(e, t));
      setDeleting(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header back title={t('settings.title')} subtitle={me.data?.email} />}>
      <Card>
        <NavRow label={t('settings.profile')} onPress={() => router.push('/settings/profile')} />
        <Divider />
        <NavRow label={t('settings.dreamPhoto')} onPress={() => router.push({ pathname: '/physique', params: { mode: 'dream' } })} />
        <Divider />
        <NavRow label={t('settings.notifications')} onPress={() => router.push('/settings/reminders')} />
        <Divider />
        <NavRow label={t('settings.changePassword')} onPress={() => router.push('/settings/password')} />
      </Card>

      <SectionTitle title={t('settings.theme')} />
      <Segmented<ThemeMode>
        value={s.themeMode}
        onChange={s.setThemeMode}
        options={[
          { value: 'dark', label: t('settings.themeDark') },
          { value: 'light', label: t('settings.themeLight') },
          { value: 'system', label: t('settings.themeSystem') },
        ]}
      />

      <SectionTitle title={t('settings.language')} />
      <Segmented<Language>
        value={s.language}
        onChange={setLanguage}
        options={[
          { value: 'en', label: 'English' },
          { value: 'hi', label: 'हिन्दी' },
        ]}
      />

      <Card>
        <SwitchRow label={t('settings.motion')} value={s.motion === 'reduced'} onChange={(v) => s.setMotion(v ? 'reduced' : 'system')} />
        <Divider />
        <SwitchRow label={t('settings.disable3d')} value={s.disable3d} onChange={s.setDisable3d} />
      </Card>

      <SectionTitle title={t('settings.privacy')} />
      <Card>
        <NavRow label={exporting ? t('common.loading') : t('settings.export')} onPress={() => !exporting && void exportData()} />
        <Divider />
        <NavRow label={t('settings.deleteAccount')} onPress={() => setDeleteOpen(true)} danger />
      </Card>

      <Button label={t('settings.logout')} variant="secondary" onPress={() => void signOut()} />
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text variant="caption" tone="faint">
          {t('settings.version', { v: Constants.expoConfig?.version ?? '1.0.0' })}
        </Text>
        <Text variant="caption" tone="faint" center>
          {t('common.notDoctor')}
        </Text>
      </View>

      <BottomSheet visible={deleteOpen} onClose={() => setDeleteOpen(false)} title={t('settings.deleteAccount')}>
        <View style={{ gap: th.spacing.lg }}>
          <Text>{t('settings.deleteConfirm')}</Text>
          <Input label={t('settings.deleteTyped')} value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} />
          <Button label={t('settings.deleteAccount')} variant="danger" disabled={confirm.trim() !== 'DELETE'} loading={deleting} onPress={() => void deleteAccount()} />
        </View>
      </BottomSheet>
    </Screen>
  );
}
