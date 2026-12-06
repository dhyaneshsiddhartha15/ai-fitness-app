import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

const ACCESS_KEY = 'fitdream.access';
const REFRESH_KEY = 'fitdream.refresh';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  accessToken: string | null;
  refreshToken: string | null;
  hydrate: () => Promise<void>;
  setTokens: (t: Tokens) => Promise<void>;
  clear: () => Promise<void>;
}

/** Tokens live in the OS keychain/keystore (expo-secure-store), never in AsyncStorage. */
export const useAuth = create<AuthState>()((set) => ({
  status: 'loading',
  accessToken: null,
  refreshToken: null,
  hydrate: async () => {
    const [accessToken, refreshToken] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
    ]);
    set({ accessToken, refreshToken, status: refreshToken ? 'signedIn' : 'signedOut' });
  },
  setTokens: async ({ accessToken, refreshToken }) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
    ]);
    set({ accessToken, refreshToken, status: 'signedIn' });
  },
  clear: async () => {
    await Promise.all([SecureStore.deleteItemAsync(ACCESS_KEY), SecureStore.deleteItemAsync(REFRESH_KEY)]);
    set({ accessToken: null, refreshToken: null, status: 'signedOut' });
  },
}));
