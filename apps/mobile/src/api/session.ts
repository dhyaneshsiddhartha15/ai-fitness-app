import { QueryClient } from '@tanstack/react-query';
import { cancelAllReminders } from '../lib/notifications';
import { useAuth } from '../store/auth';
import { useOfflineQueue } from '../store/offlineQueue';
import { ApiError } from './client';
import { authApi } from './hooks';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
    mutations: { retry: false },
  },
});

/** Signs out locally (and revokes the refresh token server-side when possible). Clears all cached user data. */
export async function signOut(opts: { remote?: boolean } = { remote: true }): Promise<void> {
  const { refreshToken, clear } = useAuth.getState();
  if (opts.remote && refreshToken) await authApi.logout(refreshToken).catch(() => undefined);
  await clear();
  useOfflineQueue.setState({ items: [] });
  await cancelAllReminders().catch(() => undefined);
  queryClient.clear();
}
