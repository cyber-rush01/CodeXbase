import type {
  AdminActivityKind,
  AdminActivityOutcome,
  AdminActivityRecord,
  AdminAuditEntry,
  AdminExportBundle,
  AdminOverviewStats,
  AdminQuestionSummary,
  AdminQuestionUpsertInput,
  AdminSnippetRecord,
  AdminSessionResponse,
  AdminUserDetail,
  AdminUserSummary,
  AdminUserUpdateInput,
  AuthUser,
  BossSessionRecord,
  CtfFlagChallengeView,
  CtfLeaderboardResponse,
  DifficultyTier,
  GlobalTopChallengersResponse,
  LanguageMeta,
  LanguageSlug,
  LearnerStateSnapshot,
  PersonalizedQuestionRecommendation,
  QuestionPool,
  RelicAuditEntry,
  RelicDefinition,
  SanitizedQuestion,
  TopicMastery,
  UnlockedRelic,
  UserSkillProfile,
} from '../core/types';
import { buildApiHeaders, resolveApiUrl } from '../core/apiConfig';
import type { GeminiErrorExplanation } from '../core/geminiErrorExplainer';
import type { PythonPracticeSnippet, PythonRunResult } from '../core/pythonPractice';

let unauthorizedHandler: (() => void) | null = null;
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function setApiUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const resolvedUrl = resolveApiUrl(url, API_BASE_URL);
  const cookieHeader = typeof document !== 'undefined' ? document.cookie : '';
  const extraHeaders =
    options?.headers && !(options.headers instanceof Headers) && !Array.isArray(options.headers)
      ? (options.headers as Record<string, string>)
      : undefined;

  const res = await fetch(resolvedUrl, {
    ...options,
    credentials: 'include',
    headers: buildApiHeaders(options?.method, cookieHeader, extraHeaders),
  });
  const data = await res.json();
  if (!res.ok) {
    if (
      res.status === 401 &&
      unauthorizedHandler &&
      !url.startsWith('/api/auth/') &&
      !url.startsWith('/api/admin/')
    ) {
      unauthorizedHandler();
    }
    throw new ApiError(
      data.error || data.detail || `Request failed (${res.status})`,
      res.status,
    );
  }
  return data as T;
}

export const api = {
  getSession: () =>
    apiFetch<{
      authenticated: boolean;
      user: AuthUser | null;
      snapshot?: LearnerStateSnapshot;
    }>('/api/auth/session'),

  login: (email: string, password: string) =>
    apiFetch<{ user: AuthUser; snapshot: LearnerStateSnapshot }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    email: string;
    username: string;
    password: string;
    focusRealm?: string;
  }) =>
    apiFetch<{ user: AuthUser; snapshot: LearnerStateSnapshot }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  getState: () => apiFetch<LearnerStateSnapshot>('/api/state'),

  updateProfile: (updates: {
    username?: string;
    focusRealm?: string;
    bio?: string;
    dailyGoalQuests?: number;
    avatarUrl?: string | null;
  }) =>
    apiFetch<LearnerStateSnapshot>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  resetState: () =>
    apiFetch<LearnerStateSnapshot>('/api/state/reset', {
      method: 'POST',
    }),

  getMissions: (language?: LanguageSlug | 'all') =>
    apiFetch<{
      realm: string;
      language: LanguageSlug | 'all';
      tracks: LanguageMeta[];
      questions: SanitizedQuestion[];
    }>(language ? `/api/missions?language=${encodeURIComponent(language)}` : '/api/missions'),

  submitMissionOrPractice: (questionId: string, code: string) =>
    apiFetch<{
      passed: boolean;
      xpAwarded: number;
      milestoneBonusAwarded: number;
      dailyChallengeBonusAwarded: number;
      editorial?: string;
      cleared: boolean;
      dailyStreak: number;
      streakIncreased: boolean;
      message: string;
      snapshot: LearnerStateSnapshot;
    }>('/api/missions/submit', {
      method: 'POST',
      body: JSON.stringify({ questionId, code }),
    }),

  getCtfArena: () =>
    apiFetch<{
      totalFlags: number;
      capturedCount: number;
      basicsClearedCount: number;
      basicsTotalCount: number;
      flags: CtfFlagChallengeView[];
    }>('/api/ctf'),

  getCtfLeaderboard: () => apiFetch<CtfLeaderboardResponse>('/api/ctf/leaderboard'),

  getTopChallengers: (limit = 5) =>
    apiFetch<GlobalTopChallengersResponse>(
      `/api/leaderboard/top-challengers?limit=${encodeURIComponent(String(limit))}`,
    ),

  submitCtfFlag: (questionId: string, code: string) =>
    apiFetch<{
      passed: boolean;
      xpAwarded: number;
      milestoneBonusAwarded: number;
      flagNumber?: number;
      flagToken?: string;
      firstCapture: boolean;
      editorial?: string;
      dailyStreak: number;
      streakIncreased: boolean;
      message: string;
      snapshot: LearnerStateSnapshot;
      ctfState: {
        totalFlags: number;
        capturedCount: number;
        basicsClearedCount: number;
        basicsTotalCount: number;
        flags: CtfFlagChallengeView[];
      };
    }>('/api/ctf/submit', {
      method: 'POST',
      body: JSON.stringify({ questionId, code }),
    }),

  castSkill: (
    relicSlug: string,
    contextType: 'practice_lesson' | 'boss_exam' | 'ctf_arena',
    missionKey: string,
    questionId: string,
  ) =>
    apiFetch<{
      allowed: boolean;
      reason?: string;
      revealedHint?: string;
      skillName?: string;
      snapshot: LearnerStateSnapshot;
    }>('/api/skills/cast', {
      method: 'POST',
      body: JSON.stringify({ relicSlug, contextType, missionKey, questionId }),
    }),

  createBossSession: (targetRelicSlug: string, language: LanguageSlug | 'all' = 'python') =>
    apiFetch<{ session: BossSessionRecord; questions: SanitizedQuestion[] }>('/api/boss/sessions', {
      method: 'POST',
      body: JSON.stringify({ targetRelicSlug, language }),
    }),

  submitBossSession: (sessionId: string, answers: Record<string, string>) =>
    apiFetch<{
      passed: boolean;
      verdict: 'ALL_INVARIANTS_SATISFIED' | 'BLIND_FAIL' | 'REJECTED';
      reason?: string;
      relicMinted?: string;
      alreadyOwned?: boolean;
      auditHash?: string;
      snapshot: LearnerStateSnapshot;
    }>(`/api/boss/sessions/${sessionId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  getRelics: () =>
    apiFetch<{
      relics: RelicDefinition[];
      unlockedRelics: UnlockedRelic[];
      featuredRelicSlug: string | null;
      auditLedger: RelicAuditEntry[];
    }>('/api/relics'),

  setFeaturedRelic: (relicSlug: string | null) =>
    apiFetch<{
      featuredRelicSlug: string | null;
      snapshot: LearnerStateSnapshot;
    }>('/api/relics/featured', {
      method: 'PUT',
      body: JSON.stringify({ relicSlug }),
    }),

  getNextAdaptive: (excludeId?: string, language: LanguageSlug | 'all' = 'all') => {
    const params = new URLSearchParams();
    if (excludeId) params.set('exclude', excludeId);
    if (language && language !== 'all') params.set('language', language);
    const qs = params.toString();
    return apiFetch<{
      question: SanitizedQuestion;
      selectedTopic: string;
      targetLevel: DifficultyTier;
      reason: string;
      topicMastery: TopicMastery[];
      skillProfile: UserSkillProfile;
      personalizedQueue: PersonalizedQuestionRecommendation[];
    }>(qs ? `/api/adaptive/next?${qs}` : '/api/adaptive/next');
  },

  runPythonPractice: (code: string, stdin = '') =>
    apiFetch<PythonRunResult>('/api/python/run', {
      method: 'POST',
      body: JSON.stringify({ code, stdin }),
    }),

  explainPythonError: (payload: { code: string; stderr: string; stdout?: string }) =>
    apiFetch<GeminiErrorExplanation>('/api/python/explain-error', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPythonSnippets: () =>
    apiFetch<{ snippets: PythonPracticeSnippet[] }>('/api/python/snippets'),

  savePythonSnippet: (payload: {
    id?: string;
    title: string;
    code: string;
    stdinText: string;
  }) =>
    apiFetch<{ snippet: PythonPracticeSnippet; snippets: PythonPracticeSnippet[] }>(
      '/api/python/snippets',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  deletePythonSnippet: (snippetId: string) =>
    apiFetch<{ deleted: boolean; snippets: PythonPracticeSnippet[] }>(
      `/api/python/snippets/${encodeURIComponent(snippetId)}`,
      {
        method: 'DELETE',
      },
    ),

  getAdminSession: () => apiFetch<AdminSessionResponse>('/api/admin/session'),

  setupAdminAccount: (payload: {
    email: string;
    username: string;
    password: string;
    passcode: string;
  }) =>
    apiFetch<{
      user: AuthUser;
      hasAdminAccount: boolean;
      needsSetup: boolean;
      usesEnvPasscode: boolean;
    }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginAdmin: (email: string, password: string) =>
    apiFetch<{
      user: AuthUser;
      hasAdminAccount: boolean;
      needsSetup: boolean;
      usesEnvPasscode: boolean;
    }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logoutAdmin: () =>
    apiFetch<{ ok: boolean }>('/api/admin/logout', {
      method: 'POST',
    }),

  rotateAdminPasscode: (currentPasscode: string, newPasscode: string) =>
    apiFetch<{ rotated: boolean }>('/api/admin/passcode', {
      method: 'POST',
      body: JSON.stringify({ currentPasscode, newPasscode }),
    }),

  getAdminOverview: () => apiFetch<AdminOverviewStats>('/api/admin/overview'),

  getAdminActivities: (params?: {
    search?: string;
    kind?: AdminActivityKind;
    outcome?: AdminActivityOutcome;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.kind && params.kind !== 'all') qs.set('kind', params.kind);
    if (params?.outcome && params.outcome !== 'all') qs.set('outcome', params.outcome);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString();
    return apiFetch<{ activities: AdminActivityRecord[] }>(
      suffix ? `/api/admin/activities?${suffix}` : '/api/admin/activities',
    );
  },

  deleteAdminActivity: (activityId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/activities/${encodeURIComponent(activityId)}`, {
      method: 'DELETE',
    }),

  getAdminUsers: (search?: string) =>
    apiFetch<{ users: AdminUserSummary[] }>(
      search ? `/api/admin/users?search=${encodeURIComponent(search)}` : '/api/admin/users',
    ),

  getAdminUserDetail: (userId: string) =>
    apiFetch<AdminUserDetail>(`/api/admin/users/${encodeURIComponent(userId)}`),

  updateAdminUser: (userId: string, updates: AdminUserUpdateInput) =>
    apiFetch<AdminUserDetail>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  toggleAdminUserRelic: (userId: string, relicSlug: string, grant: boolean) =>
    apiFetch<AdminUserDetail>(`/api/admin/users/${encodeURIComponent(userId)}/relics`, {
      method: 'POST',
      body: JSON.stringify({ relicSlug, grant }),
    }),

  resetAdminUserProgress: (userId: string) =>
    apiFetch<AdminUserDetail>(`/api/admin/users/${encodeURIComponent(userId)}/reset`, {
      method: 'POST',
    }),

  deleteAdminUser: (userId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }),

  getAdminQuestions: (params?: {
    language?: LanguageSlug | 'all';
    pool?: QuestionPool | 'all';
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.language && params.language !== 'all') qs.set('language', params.language);
    if (params?.pool && params.pool !== 'all') qs.set('pool', params.pool);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString();
    return apiFetch<{ questions: AdminQuestionSummary[] }>(
      suffix ? `/api/admin/questions?${suffix}` : '/api/admin/questions',
    );
  },

  saveAdminQuestion: (payload: AdminQuestionUpsertInput) =>
    payload.id
      ? apiFetch<{ question: AdminQuestionSummary }>(
          `/api/admin/questions/${encodeURIComponent(payload.id)}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
        )
      : apiFetch<{ question: AdminQuestionSummary }>('/api/admin/questions', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),

  deleteAdminQuestion: (questionId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/questions/${encodeURIComponent(questionId)}`, {
      method: 'DELETE',
    }),

  getAdminSnippets: (search?: string) =>
    apiFetch<{ snippets: AdminSnippetRecord[] }>(
      search ? `/api/admin/snippets?search=${encodeURIComponent(search)}` : '/api/admin/snippets',
    ),

  deleteAdminSnippet: (snippetId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/admin/snippets/${encodeURIComponent(snippetId)}`, {
      method: 'DELETE',
    }),

  getAdminAuditLogs: (limit = 100) =>
    apiFetch<{ auditLogs: AdminAuditEntry[] }>(`/api/admin/audit-logs?limit=${limit}`),

  exportAdminDataBundle: () => apiFetch<AdminExportBundle>('/api/admin/export'),
};
