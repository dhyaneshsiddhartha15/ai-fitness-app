import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { today } from '../lib/date';
import { api, upload } from './client';
import type {
  AdaptiveResult,
  BarcodeProduct,
  CoachMessage,
  FoodAnalysis,
  FoodDay,
  FoodDiary,
  FoodItem,
  FoodLog,
  MealType,
  Me,
  Milestone,
  MilestoneType,
  NextWeight,
  Overview,
  Photo,
  PhysiqueAnalysis,
  Plan,
  PlanVersion,
  Profile,
  ProfileInput,
  ProgressComparison,
  ProteinWeek,
  Range,
  Reminders,
  TodayView,
  TokenPair,
  WaterDay,
  WeekView,
  WeeklySummary,
  WeightEntry,
  WorkoutLog,
} from './types';

export const qk = {
  me: ['me'] as const,
  profile: ['profile'] as const,
  plan: ['plan', 'active'] as const,
  versions: ['plan', 'versions'] as const,
  today: (d: string) => ['plan', 'today', d] as const,
  week: (n?: number) => ['plan', 'week', n ?? 'current'] as const,
  physique: ['physique'] as const,
  photos: (kind?: string) => ['photos', kind ?? 'all'] as const,
  photoUrl: (id: string) => ['photo-url', id] as const,
  foodDay: (d: string) => ['food', 'day', d] as const,
  diary: (from: string, to: string) => ['food', 'diary', from, to] as const,
  water: (d: string) => ['water', d] as const,
  weight: (r: Range) => ['weight', r] as const,
  sleep: (r: Range) => ['sleep', r] as const,
  workouts: (from: string, to: string) => ['workouts', from, to] as const,
  next: (names: string) => ['workouts', 'next', names] as const,
  overview: (r: Range) => ['dashboard', r] as const,
  protein: ['dashboard', 'protein-week'] as const,
  summary: ['dashboard', 'summary'] as const,
  milestones: ['milestones'] as const,
  coach: ['coach'] as const,
  reminders: ['reminders'] as const,
};

function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: QueryKey[]) => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: k })));
}

// ---------------------------------------------------------------- auth & profile

export const authApi = {
  login: (email: string, password: string) => api<TokenPair>('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (body: { email: string; password: string; name?: string; language?: 'en' | 'hi' }) =>
    api<TokenPair>('/auth/register', { method: 'POST', body, auth: false }),
  logout: (refreshToken: string) => api<void>('/auth/logout', { method: 'POST', body: { refreshToken } }),
  forgot: (email: string) => api<{ ok: true }>('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  reset: (token: string, newPassword: string) =>
    api<void>('/auth/reset-password', { method: 'POST', body: { token, newPassword }, auth: false }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<void>('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),
};

export const useMe = (enabled = true) => useQuery({ queryKey: qk.me, queryFn: () => api<Me>('/users/me'), enabled });

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { language?: 'en' | 'hi'; name?: string }) => api<Me>('/users/me', { method: 'PATCH', body }),
    onSuccess: (me) => qc.setQueryData(qk.me, me),
  });
}

export const useProfile = () => useQuery({ queryKey: qk.profile, queryFn: () => api<Profile>('/profile') });

export function useSaveProfile() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (body: ProfileInput) => api<{ profile: Profile }>('/profile', { method: 'PUT', body }),
    onSuccess: () => inv(qk.me, qk.profile, ['weight'], ['dashboard'], ['food']),
  });
}

export const accountApi = {
  export: () => api<Record<string, unknown>>('/users/me/export'),
  delete: () => api<void>('/users/me', { method: 'DELETE', timeoutMs: 60_000 }),
};

// ---------------------------------------------------------------- photos & physique

export function useUploadPhoto() {
  return useMutation({
    mutationFn: ({ uri, kind }: { uri: string; kind: Photo['kind'] }) => upload<Photo>('/photos', uri, { kind, date: today() }),
  });
}

export const usePhysique = () =>
  useQuery({ queryKey: qk.physique, queryFn: () => api<PhysiqueAnalysis | null>('/photos/physique-analysis/latest') });

export function useAnalyzePhysique() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { currentPhotoId: string; dreamPhotoId: string }) =>
      api<PhysiqueAnalysis>('/photos/physique-analysis', { method: 'POST', body, timeoutMs: 120_000 }),
    onSuccess: (a) => qc.setQueryData(qk.physique, a),
  });
}

export const usePhotos = (kind?: Photo['kind']) =>
  useQuery({ queryKey: qk.photos(kind), queryFn: () => api<Photo[]>('/photos', { query: { kind } }) });

/** Short-lived signed URL (~10 min). Refetched before it expires. */
export const usePhotoUrl = (id: string | null | undefined) =>
  useQuery({
    queryKey: qk.photoUrl(id ?? ''),
    queryFn: () => api<{ url: string; expiresAt: number }>(`/photos/${id}/url`),
    enabled: Boolean(id),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
  });

export function useAddProgress() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: ({ uri, force }: { uri: string; force?: boolean }) =>
      upload<{ photo: Photo; comparison: ProgressComparison | null }>('/photos/progress', uri, {
        date: today(),
        force: force ? 'true' : 'false',
      }, 120_000),
    onSuccess: () => inv(['photos'], qk.milestones),
  });
}

export function useDeletePhoto() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/photos/${id}`, { method: 'DELETE' }),
    onSuccess: () => inv(['photos'], ['food']),
  });
}

// ---------------------------------------------------------------- plans

export const useActivePlan = (enabled = true) =>
  useQuery({ queryKey: qk.plan, queryFn: () => api<Plan | null>('/plans/active'), enabled });

export const usePlanVersions = () => useQuery({ queryKey: qk.versions, queryFn: () => api<PlanVersion[]>('/plans/versions') });

export const usePlanById = (id: string | null) =>
  useQuery({ queryKey: ['plan', 'id', id], queryFn: () => api<Plan>(`/plans/${id}`), enabled: Boolean(id) });

export const useToday = (enabled = true) => {
  const d = today();
  return useQuery({ queryKey: qk.today(d), queryFn: () => api<TodayView>('/plans/today', { query: { date: d } }), enabled });
};

export const useWeek = (n?: number, enabled = true) =>
  useQuery({ queryKey: qk.week(n), queryFn: () => api<WeekView>(n ? `/plans/week/${n}` : '/plans/week'), enabled });

export function useGeneratePlan() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (durationWeeks: number) =>
      api<Plan>('/plans/generate', { method: 'POST', body: { durationWeeks, startDate: today() }, timeoutMs: 240_000 }),
    onSuccess: () => inv(['plan'], ['dashboard'], ['food']),
  });
}

export function useTick() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: ({ kind, done, date = today() }: { kind: 'workout' | 'diet'; done: boolean; date?: string }) =>
      api<void>('/plans/today/done', { method: done ? 'POST' : 'DELETE', body: { kind, date }, offline: true }),
    onSettled: () => inv(['plan'], ['dashboard']),
  });
}

export function useAdaptiveCheck() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: () => api<AdaptiveResult>('/plans/adaptive-check', { method: 'POST' }),
    onSuccess: (r) => (r.action === 'adapt' ? inv(['plan']) : undefined),
  });
}

// ---------------------------------------------------------------- food

export function useAnalyzeFood() {
  return useMutation({
    mutationFn: (uri: string) => upload<FoodAnalysis>('/food/analyze-photo', uri, { date: today() }, 120_000),
  });
}

export const lookupBarcode = (code: string) => api<BarcodeProduct>(`/food/barcode/${encodeURIComponent(code)}`);

export interface CreateFood {
  date?: string;
  meal: MealType;
  source: FoodLog['source'];
  items: FoodItem[];
  note?: string;
  photoId?: string;
  barcode?: string;
}

export function useCreateFood() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (body: CreateFood) =>
      api<FoodLog>('/food/logs', { method: 'POST', body: { date: today(), ...body }, offline: !body.photoId }),
    onSettled: () => inv(['food'], ['dashboard']),
  });
}

export function useUpdateFood() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; note?: string; meal?: MealType; items?: FoodItem[] }) =>
      api<FoodLog>(`/food/logs/${id}`, { method: 'PATCH', body }),
    onSuccess: () => inv(['food'], ['dashboard']),
  });
}

export function useDeleteFood() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/food/logs/${id}`, { method: 'DELETE' }),
    onSuccess: () => inv(['food'], ['dashboard']),
  });
}

export const useFoodDay = (date: string) =>
  useQuery({ queryKey: qk.foodDay(date), queryFn: () => api<FoodDay>('/food/day', { query: { date } }) });

export const useDiary = (from: string, to: string) =>
  useQuery({ queryKey: qk.diary(from, to), queryFn: () => api<FoodDiary>('/food/diary', { query: { from, to } }) });

// ---------------------------------------------------------------- water, sleep, weight

export const useWaterDay = (date = today()) =>
  useQuery({ queryKey: qk.water(date), queryFn: () => api<WaterDay>('/water/day', { query: { date } }) });

export function useAddWater() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ml: number) => api<WaterDay>('/water', { method: 'POST', body: { ml, date: today() }, offline: true }),
    onMutate: async (ml) => {
      const key = qk.water(today());
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<WaterDay>(key);
      if (prev) qc.setQueryData<WaterDay>(key, { ...prev, totalMl: prev.totalMl + ml, entries: prev.entries + 1 });
      return { prev };
    },
    onError: (e, _ml, ctx) => {
      // Keep the optimistic value when the request was queued offline.
      if ((e as { code?: string }).code !== 'OFFLINE_QUEUED' && ctx?.prev) qc.setQueryData(qk.water(today()), ctx.prev);
    },
    onSuccess: (d) => qc.setQueryData(qk.water(today()), d),
    onSettled: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  });
}

export function useUndoWater() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<WaterDay>('/water/last', { method: 'DELETE', query: { date: today() } }),
    onSuccess: (d) => qc.setQueryData(qk.water(today()), d),
  });
}

export const useSleep = (range: Range) =>
  useQuery({
    queryKey: qk.sleep(range),
    queryFn: () => api<{ date: string; hours: number; quality: number }[]>('/sleep', { query: { range } }),
  });

export function useLogSleep() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (body: { hours: number; quality?: number; date?: string }) =>
      api<unknown>('/sleep', { method: 'POST', body: { date: today(), ...body }, offline: true }),
    onSettled: () => inv(['sleep'], ['dashboard']),
  });
}

export const useWeight = (range: Range) =>
  useQuery({ queryKey: qk.weight(range), queryFn: () => api<WeightEntry[]>('/weight', { query: { range } }) });

export function useLogWeight() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (body: { weightKg: number; waistCm?: number; chestCm?: number; armCm?: number; date?: string }) =>
      api<unknown>('/weight', { method: 'POST', body: { date: today(), ...body }, offline: true }),
    onSettled: () => inv(['weight'], ['dashboard'], qk.profile, qk.milestones),
  });
}

export function useDeleteWeight() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (date: string) => api<void>(`/weight/${date}`, { method: 'DELETE' }),
    onSuccess: () => inv(['weight'], ['dashboard']),
  });
}

// ---------------------------------------------------------------- workouts

export const useWorkoutLogs = (from: string, to: string) =>
  useQuery({ queryKey: qk.workouts(from, to), queryFn: () => api<WorkoutLog[]>('/workouts/logs', { query: { from, to } }) });

export const useNextWeights = (names: string[]) => {
  const joined = names.join('|');
  return useQuery({
    queryKey: qk.next(joined),
    queryFn: () => api<NextWeight[]>('/workouts/next-weights', { query: { exercises: joined } }),
    enabled: names.length > 0,
  });
};

export function useLogWorkout() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (body: { exerciseName: string; targetReps: number; targetSets: number; sets: { reps: number; weightKg: number }[]; date?: string }) =>
      api<{ log: WorkoutLog; next: NextWeight; newMilestones: MilestoneType[] }>('/workouts/logs', {
        method: 'POST',
        body: { date: today(), ...body },
        offline: true,
      }),
    onSettled: () => inv(['workouts'], ['dashboard'], qk.milestones),
  });
}

// ---------------------------------------------------------------- dashboard

export const useOverview = (range: Range) =>
  useQuery({ queryKey: qk.overview(range), queryFn: () => api<Overview>('/dashboard', { query: { range, to: today() } }) });

export const useProteinWeek = () =>
  useQuery({ queryKey: qk.protein, queryFn: () => api<ProteinWeek>('/dashboard/protein-week', { query: { to: today() } }) });

export const useSummary = () => useQuery({ queryKey: qk.summary, queryFn: () => api<WeeklySummary | null>('/dashboard/summary/latest') });

export function useGenerateSummary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<WeeklySummary>('/dashboard/summary/generate', { method: 'POST', timeoutMs: 90_000 }),
    onSuccess: (s) => qc.setQueryData(qk.summary, s),
  });
}

export const useMilestones = () => useQuery({ queryKey: qk.milestones, queryFn: () => api<Milestone[]>('/dashboard/milestones') });

export function useMarkMilestoneSeen() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/dashboard/milestones/${id}/seen`, { method: 'POST' }),
    onSuccess: () => inv(qk.milestones),
  });
}

// ---------------------------------------------------------------- coach

export const useCoach = () => useQuery({ queryKey: qk.coach, queryFn: () => api<CoachMessage[]>('/coach/messages') });

export function useSendCoach() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => api<CoachMessage>('/coach/messages', { method: 'POST', body: { content }, timeoutMs: 90_000 }),
    onMutate: (content) => {
      const prev = qc.getQueryData<CoachMessage[]>(qk.coach) ?? [];
      const optimistic: CoachMessage = { id: `local-${Date.now()}`, role: 'user', content, createdAt: new Date().toISOString() };
      qc.setQueryData<CoachMessage[]>(qk.coach, [...prev, optimistic]);
      return { prev };
    },
    onSuccess: (reply) => qc.setQueryData<CoachMessage[]>(qk.coach, (m = []) => [...m, reply]),
    onError: (_e, _c, ctx) => ctx && qc.setQueryData(qk.coach, ctx.prev),
  });
}

export function useClearCoach() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/coach/messages', { method: 'DELETE' }),
    onSuccess: () => qc.setQueryData(qk.coach, []),
  });
}

// ---------------------------------------------------------------- reminders

export const useReminders = () => useQuery({ queryKey: qk.reminders, queryFn: () => api<Reminders>('/notifications/reminders') });

export function useSaveReminders() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Reminders>) => api<Reminders>('/notifications/reminders', { method: 'PUT', body }),
    onSuccess: (r) => qc.setQueryData(qk.reminders, r),
  });
}
