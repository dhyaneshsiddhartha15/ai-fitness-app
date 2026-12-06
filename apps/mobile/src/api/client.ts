import { getNetworkStateAsync } from 'expo-network';
import { useAuth, type Tokens } from '../store/auth';
import { useOfflineQueue, type QueuedRequest } from '../store/offlineQueue';
import { API_URL } from './config';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isNetwork(): boolean {
    return this.status === 0;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  form?: FormData;
  auth?: boolean;
  /** Queue the request for later if the device is offline (logging endpoints only). */
  offline?: boolean;
  timeoutMs?: number;
}

let refreshing: Promise<boolean> | null = null;

/** Single-flight refresh: concurrent 401s share one refresh call (rotation-safe). */
async function refreshTokens(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const { refreshToken, setTokens, clear } = useAuth.getState();
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) await clear();
        return false;
      }
      await setTokens((await res.json()) as Tokens);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => {
        refreshing = null;
      }, 0);
    }
  })();
  return refreshing;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = `${API_URL}${path}`;
  if (!query) return url;
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return qs ? `${url}?${qs}` : url;
}

async function parseError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`;
  let code: string | undefined;
  try {
    const body = (await res.json()) as { message?: string | string[]; code?: string };
    if (Array.isArray(body.message)) message = body.message.join('\n');
    else if (body.message) message = body.message;
    code = body.code;
  } catch {
    /* non-JSON body */
  }
  return new ApiError(res.status, message, code);
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, form, auth = true, timeoutMs = 30_000 } = opts;

  const send = async (): Promise<Response> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = useAuth.getState().accessToken;
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fetch(buildUrl(path, query), {
        method,
        headers,
        body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && auth && (await refreshTokens())) res = await send();
  } catch {
    if (opts.offline && method !== 'GET' && !form) {
      useOfflineQueue.getState().enqueue({ method, path, body });
      throw new ApiError(0, 'offline_queued', 'OFFLINE_QUEUED');
    }
    throw new ApiError(0, 'network');
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** Multipart upload of a local image URI (already resized on device). */
export function upload<T>(path: string, uri: string, fields: Record<string, string> = {}, timeoutMs = 90_000): Promise<T> {
  const form = new FormData();
  const name = uri.split('/').pop() ?? 'photo.jpg';
  // React Native's FormData accepts { uri, name, type } file descriptors.
  form.append('file', { uri, name, type: 'image/jpeg' } as unknown as Blob);
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return api<T>(path, { method: 'POST', form, timeoutMs });
}

/** Replays queued offline logging requests. Drops items that fail with a 4xx (invalid now). */
export async function flushQueue(): Promise<number> {
  const state = await getNetworkStateAsync().catch(() => null);
  if (state && state.isInternetReachable === false) return 0;
  const { items, remove, bump } = useOfflineQueue.getState();
  let sent = 0;
  for (const item of items as QueuedRequest[]) {
    try {
      await api(item.path, { method: item.method, body: item.body });
      remove(item.id);
      sent++;
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) remove(item.id);
      else {
        bump(item.id);
        break;
      }
    }
  }
  return sent;
}
