import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * API base URL. EXPO_PUBLIC_API_URL wins; otherwise, in development we reuse the
 * host of the Metro dev server (so a physical phone on the same Wi-Fi works) on port 4000.
 */
function resolveBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const host = hostUri.split(':')[0];
  if (host) return `http://${host}:4000/api/v1`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000/api/v1' : 'http://localhost:4000/api/v1';
}

export const API_URL = resolveBaseUrl();
