import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getIdToken } from './auth';
import { weekDate } from './dates';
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
  /** Average of this week. The name is from when it covered the last 7 days. */
  avgScore7d: number | null;
  activity: string[];
  records: {
    exerciseId: string;
    name: string;
    bestWeight: number;
    lastWeight: number;
    bestScore: number | null;
    /** Heaviest set of each workout, oldest first. Missing while an older server is still running after an update. */
    history?: { date: string; weight: number }[];
  }[];
  topMistakes: (MistakeType & { count: number })[];
  week: { sets: number; reps: number; volume: number };
  /** Missing while an older server is still running after an update. */
  trained?: { exerciseId: string; sets: number }[];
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

export interface DobbyChart {
  kind: 'line' | 'bar';
  title: string;
  unit: string;
  points: { label: string; value: number }[];
}

export interface DobbyReply {
  text: string;
  charts: DobbyChart[];
  screen: 'today' | 'exercises' | 'progress' | 'coach' | 'profile' | 'gyms' | null;
  agents: string[];
}

export type ChatMessage = { role: 'user'; text: string } | ({ role: 'assistant' } & DobbyReply);

/** Days are YYYY-MM-DD in the user's time zone. The rules are in server/src/streak.ts. */
export interface Streak {
  today: string;
  activeToday: boolean;
  days: number;
  live: boolean;
  marks: { day: string; kind: 'PUNCH' | 'RESTORE' }[];
  ended: { days: number; lastDay: string; missed: string[]; chancesLeft: number; canRestore: boolean } | null;
}

// ---------- Hooks ----------
export const useCatalog = () => useQuery({ queryKey: ['catalog'], queryFn: () => api<Catalog>('/catalog'), staleTime: Infinity });
export const useProfile = () => useQuery({ queryKey: ['me'], queryFn: () => api<Profile>('/me') });
/** Weekly numbers start at Monday 00:00 on this phone. */
export const useStats = () => {
  const since = weekDate(1).toISOString();
  return useQuery({ queryKey: ['stats', since], queryFn: () => api<Stats>(`/stats?since=${since}`) });
};
export const useSessions = () => useQuery({ queryKey: ['sessions'], queryFn: () => api<SessionSummary[]>('/sessions') });
/** The day is in the key, so an app left open overnight asks again. */
const streakKey = () => ['streak', new Date().toDateString()];
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const useStreak = () => useQuery({ queryKey: streakKey(), queryFn: () => api<Streak>(`/streak?timeZone=${encodeURIComponent(timeZone())}`) });
const useStreakAction = (action: 'punch' | 'restore') => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Streak>(`/streak/${action}`, { method: 'POST', body: JSON.stringify({ timeZone: timeZone() }) }),
    onSuccess: (streak) => qc.setQueryData(streakKey(), streak),
  });
};
export const usePunchIn = () => useStreakAction('punch');
export const useRestoreStreak = () => useStreakAction('restore');
export const useSession = (id: number | null) =>
  useQuery({ queryKey: ['session', id], queryFn: () => api<SessionDetail>(`/sessions/${id}`), enabled: id != null });

/** Refresh every view that shows workout history. */
function useInvalidateHistory() {
  const qc = useQueryClient();
  return () => Promise.all(['stats', 'sessions', 'session', 'streak'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

/** What Dobby keeps about the user between chats. */
export const useMemories = () => useQuery({ queryKey: ['memories'], queryFn: () => api<{ id: number; fact: string }[]>('/memories') });
export function useForget() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => api<void>(`/memories/${id}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['memories'] }) });
}

/** The chat with Dobby. It lives in the query cache only: gone after closing the app or signing out. */
export function useChat() {
  const qc = useQueryClient();
  const key = ['chat'];
  const { data: messages } = useQuery<ChatMessage[]>({ queryKey: key, queryFn: () => [], initialData: [], staleTime: Infinity, gcTime: Infinity });
  const reply = useMutation({
    mutationKey: key,
    mutationFn: (chat: ChatMessage[]) =>
      api<DobbyReply>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: chat.slice(-9).map(({ role, text }) => ({ role, text: text.slice(0, 2000) })),
          timeZone: timeZone(),
        }),
      }),
    onSuccess: (answer, chat) => {
      qc.setQueryData<ChatMessage[]>(key, [...chat, { role: 'assistant', ...answer }]);
      void qc.invalidateQueries({ queryKey: ['memories'] });
    },
  });
  return {
    messages,
    thinking: useIsMutating({ mutationKey: key }) > 0,
    error: reply.error,
    send(text: string) {
      const chat: ChatMessage[] = [...messages, { role: 'user', text }];
      qc.setQueryData(key, chat);
      reply.mutate(chat);
    },
    retry: () => reply.mutate(messages),
    clear() {
      reply.reset();
      qc.setQueryData(key, []);
    },
  };
}

export function useSaveSet() {
  const refresh = useInvalidateHistory();
  return useMutation({
    mutationFn: (set: NewSet) => api<{ sessionId: number; setId: number; setNo: number }>('/sets', { method: 'POST', body: JSON.stringify(set) }),
    onSuccess: refresh,
  });
}

export function useEditWeight() {
  const refresh = useInvalidateHistory();
  return useMutation({
    mutationFn: ({ setId, weight }: { setId: number; weight: number }) => api<void>(`/sets/${setId}`, { method: 'PATCH', body: JSON.stringify({ weight }) }),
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
    mutationFn: (patch: Partial<Omit<Profile, 'userId'>>) => api<Profile>('/me', { method: 'PATCH', body: JSON.stringify(patch) }),
    onSuccess: (me) => {
      // A new unit changes every saved weight. Removed, not refreshed, so an old number never shows with the new unit.
      if (me.unit !== qc.getQueryData<Profile>(['me'])?.unit) ['stats', 'sessions', 'session'].forEach((k) => qc.removeQueries({ queryKey: [k] }));
      qc.setQueryData(['me'], me);
    },
  });
}
