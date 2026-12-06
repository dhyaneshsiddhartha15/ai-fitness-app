import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { BackButton, Button, EmptyState, Screen, Text } from '../components/ui';
import { haptic } from '../lib/haptics';
import { useTheme } from '../theme';

/** Barcode scanning with expo-camera (expo-barcode-scanner was removed from the Expo SDK). */
export default function Barcode() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const [perm, request] = useCameraPermissions();
  const handled = useRef(false);

  const onScan = (r: BarcodeScanningResult) => {
    if (handled.current || !/^\d{6,14}$/.test(r.data)) return;
    handled.current = true;
    haptic.success();
    router.replace({ pathname: '/food-entry', params: { mode: 'barcode', barcode: r.data } });
  };

  if (!perm) return <View style={{ flex: 1, backgroundColor: th.colors.bg }} />;
  if (!perm.granted) {
    return (
      <Screen edges={['top', 'bottom']} scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <EmptyState title={t('log.barcode')} subtitle={t('common.permissionDenied')} action={{ label: t('common.continue'), onPress: () => void request() }} />
        <Button label={t('common.back')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={onScan}
      />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
        <View style={{ width: 260, height: 160, borderRadius: th.radii.xl, borderWidth: 3, borderColor: th.colors.accentTo }} />
        <Text style={{ color: '#fff', marginTop: th.spacing.lg }} center>
          {t('log.scanHint')}
        </Text>
      </View>
      <View style={{ position: 'absolute', top: 56, left: 20 }}>
        <BackButton />
      </View>
    </View>
  );
}
