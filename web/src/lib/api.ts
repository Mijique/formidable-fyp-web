import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getIdToken } from './auth';
import type { CameraPosition, FormRule } from '@/ai/types';

/** Empty in development (Vite proxies /api), the Render URL in production. */
const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const NO_SERVER = 'Cannot reach the server. Check your internet connection and try again.';

/** The free server sleeps when unused and answers 502 to 504, or not at all, while it starts. Keep trying for about a minute. */
export const retryRequest = (failures: number, error: Error) =>
  error instanceof ApiError && (error.status === 0 || (error.status >= 502 && error.status <= 504)) ? failures < 6 : failures < 1;

/** Start the sleeping server early, so it is ready after signing in. */
export const wakeServer = () => void fetch(`${API_BASE}/api/health`).catch(() => {});

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getIdToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, NO_SERVER);
  }
  if (res.status === 204) return undefined as T;
  if (res.status >= 502 && res.status <= 504) throw new ApiError(res.status, NO_SERVER);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

// ---------- Types returned by the server ----------
export type SplitDay = 'PUSH' | 'PULL' | 'LEG';

export interface Exercise {
  exerciseId: string;
  name: string;
  splitDay: SplitDay;
  muscles: string;
  benchAngleMin: number | null;
  benchAngleMax: number | null;
  liveCoach: boolean;
  phonePlacement: string | null;
  steps: string[];
  commonMistakes: string[];
  rules: FormRule[];
}

export interface MistakeType {
  code: string;
  label: string;
  tip: string;
}

export interface Catalog {
  exercises: Exercise[];
  schedule: { dayOfWeek: number; splitDay: SplitDay | 'REST' }[];
  mistakeTypes: MistakeType[];
}

export interface Profile {
  userId: string;
  displayName: string | null;
  photoUrl: string | null;
  level: 'BEGINNER' | 'INTERMEDIATE';
  unit: 'KG' | 'LB';
  voiceOn: boolean;
  restSec: number;
  heightCm: number | null;
  weightKg: number | null;
}

export interface SessionSummary {
  sessionId: number;
  startedAt: string;
  source: 'LIVE' | 'VIDEO';
  splitDay: SplitDay;
  sets: number;
  reps: number;
  avgScore: number | null;
  maxWeight: number | null;
  exercises: string | null;
}

export interface SessionDetail {
  sessionId: number;
  startedAt: string;
  source: 'LIVE' | 'VIDEO';
  sets: {
    setId: number;
    setNo: number;
    exerciseName: string;
    camera: CameraPosition;
    weight: number;
    repsCount: number;
    setScore: number | null;
    reps: { repNo: number; score: number; mistakes: string[] }[];
  }[];
}

export interface Stats {
  avgScore7d: number | null;
  activity: string[];
  records: { exerciseId: string; name: string; bestWeight: number; lastWeight: number; bestScore: number | null }[];
  topMistakes: (MistakeType & { count: number })[];
  week: { sets: number; reps: number; volume: number };
}

export interface NewSet {
  sessionId?: number;
  source: 'LIVE' | 'VIDEO';
  exerciseId: string;
  camera: CameraPosition;
  weight: number;
  setScore: number | null;
  reps: {
    repNo: number;
    score: number;
    minElbowAngle: number;
    maxElbowAngle: number;
    eccentricSec: number;
    maxFlareAngle: number | null;
    mistakes: string[];
  }[];
}

// ---------- Hooks ----------
export const useCatalog = () => useQuery({ queryKey: ['catalog'], queryFn: () => api<Catalog>('/catalog'), staleTime: Infinity });
export const useProfile = () => useQuery({ queryKey: ['me'], queryFn: () => api<Profile>('/me') });
export const useStats = () => useQuery({ queryKey: ['stats'], queryFn: () => api<Stats>('/stats') });
export const useSessions = () => useQuery({ queryKey: ['sessions'], queryFn: () => api<SessionSummary[]>('/sessions') });
export const useSession = (id: number | null) =>
  useQuery({ queryKey: ['session', id], queryFn: () => api<SessionDetail>(`/sessions/${id}`), enabled: id != null });

/** Refresh every view that shows workout history. */
function useInvalidateHistory() {
  const qc = useQueryClient();
  return () => Promise.all(['stats', 'sessions', 'session'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

export function useSaveSet() {
  const refresh = useInvalidateHistory();
  return useMutation({
    mutationFn: (set: NewSet) => api<{ sessionId: number; setId: number; setNo: number }>('/sets', { method: 'POST', body: JSON.stringify(set) }),
    onSuccess: refresh,
  });
}

export function useDeleteSession() {
  const refresh = useInvalidateHistory();
  return useMutation({ mutationFn: (id: number) => api<void>(`/sessions/${id}`, { method: 'DELETE' }), onSuccess: refresh });
}

export function useDeleteAllData() {
  const refresh = useInvalidateHistory();
  return useMutation({ mutationFn: () => api<void>('/me/data', { method: 'DELETE' }), onSuccess: refresh });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Omit<Profile, 'userId' | 'photoUrl'>>) => api<Profile>('/me', { method: 'PATCH', body: JSON.stringify(patch) }),
    onSuccess: (me) => qc.setQueryData(['me'], me),
  });
}
