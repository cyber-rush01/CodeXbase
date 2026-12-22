import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Code2,
  Database,
  Download,
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { LANGUAGE_TRACKS, MVP_RELICS } from '../core/curriculumData';
import type {
  AdminActivityKind,
  AdminActivityOutcome,
  AdminActivityRecord,
  AdminAuditEntry,
  AdminOverviewStats,
  AdminQuestionSummary,
  AdminQuestionUpsertInput,
  AdminSnippetRecord,
  AdminUserDetail,
  AdminUserSummary,
  AuthUser,
  DifficultyTier,
  LanguageSlug,
  QuestionPool,
  QuestionType,
  UserRole,
} from '../core/types';
import { api } from './api';
import { CodeXShimmerSkeleton } from './MotionPrimitives';

type AdminSection = 'activities' | 'users' | 'questions' | 'data';

interface AdminViewProps {
  currentUser: AuthUser;
  usesEnvPasscode: boolean;
  onLearnerRefreshNeeded?: () => void;
}

const QUESTION_POOLS: Array<{ value: QuestionPool; label: string }> = [
  { value: 'lesson', label: 'Lesson' },
  { value: 'ctf_arena', label: 'Challenge (CTF)' },
  { value: 'adaptive_practice', label: 'Smart Practice' },
  { value: 'tutorial_boss', label: 'Warmup Final Test' },
  { value: 'real_boss', label: 'Final Test' },
];

function formatTimestamp(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const d = new Date(ms);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatIsoDate(iso: string | null): string {
  if (!iso) return 'Never';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function createEmptyQuestionForm(): AdminQuestionUpsertInput & {
  acceptedVariantsText: string;
  tapChipsText: string;
} {
  return {
    id: '',
    language: 'python',
    pool: 'lesson',
    topic: 'Variables & Casting',
    title: '',
    difficulty: 1,
    questionType: 'fill_in',
    missionNumber: 1,
    missionTitle: 'Unit 1: Custom Practice',
    flagNumber: null,
    flagToken: null,
    prompt: '',
    starterCode: '',
    sampleCase: '',
    editorial: '',
    canonicalAnswer: '',
    acceptedVariants: [],
    fullSolution: '',
    tapChips: [],
    acceptedVariantsText: '',
    tapChipsText: '',
  };
}

export function AdminView({
  currentUser,
  usesEnvPasscode,
  onLearnerRefreshNeeded = () => {},
}: AdminViewProps) {

  // Admin workspace state
  const [section, setSection] = useState<AdminSection>('activities');
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Activities tab state
  const [activities, setActivities] = useState<AdminActivityRecord[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityKind, setActivityKind] = useState<AdminActivityKind>('all');
  const [activityOutcome, setActivityOutcome] = useState<AdminActivityOutcome>('all');
  const [confirmDeleteActivityId, setConfirmDeleteActivityId] = useState<string | null>(null);

  // Users tab state
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<AdminUserDetail | null>(null);
  const [userDetailLoading, setUserDetailLoading] = useState(false);
  const [editUserForm, setEditUserForm] = useState<{
    username: string;
    email: string;
    focusRealm: string;
    bio: string;
    xp: number;
    dailyStreak: number;
    dailyGoalQuests: number;
    role: UserRole;
  } | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [confirmUserAction, setConfirmUserAction] = useState<'reset' | 'delete' | null>(null);

  // Questions tab state
  const [questions, setQuestions] = useState<AdminQuestionSummary[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questionLangFilter, setQuestionLangFilter] = useState<LanguageSlug | 'all'>('all');
  const [questionPoolFilter, setQuestionPoolFilter] = useState<QuestionPool | 'all'>('all');
  const [questionSearch, setQuestionSearch] = useState('');
  const [editingQuestion, setEditingQuestion] = useState<
    (AdminQuestionUpsertInput & {
      isNew: boolean;
      acceptedVariantsText: string;
      tapChipsText: string;
    }) | null
  >(null);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [confirmDeleteQuestionId, setConfirmDeleteQuestionId] = useState<string | null>(null);

  // Snippets & Audit tab state
  const [snippets, setSnippets] = useState<AdminSnippetRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [snippetSearch, setSnippetSearch] = useState('');
  const [expandedSnippetId, setExpandedSnippetId] = useState<string | null>(null);
  const [confirmDeleteSnippetId, setConfirmDeleteSnippetId] = useState<string | null>(null);
  const [currentPasscodeInput, setCurrentPasscodeInput] = useState('');
  const [newPasscodeInput, setNewPasscodeInput] = useState('');
  const [rotatingPasscode, setRotatingPasscode] = useState(false);



  const loadOverview = useCallback(async () => {
    try {
      const data = await api.getAdminOverview();
      setOverview(data);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load admin summary.');
    }
  }, []);

  const loadActivities = useCallback(async () => {
    setActivitiesLoading(true);
    setWorkspaceError(null);
    try {
      const res = await api.getAdminActivities({
        search: activitySearch,
        kind: activityKind,
        outcome: activityOutcome,
        limit: 120,
      });
      setActivities(res.activities);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load user activities.');
    } finally {
      setActivitiesLoading(false);
    }
  }, [activitySearch, activityKind, activityOutcome]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setWorkspaceError(null);
    try {
      const res = await api.getAdminUsers(userSearch);
      setUsers(res.users);
      setSelectedUserId((prev) => {
        if (prev && res.users.some((u) => u.id === prev)) return prev;
        return res.users[0]?.id ?? null;
      });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setUsersLoading(false);
    }
  }, [userSearch]);

  const loadUserDetail = useCallback(async (userId: string) => {
    setUserDetailLoading(true);
    setConfirmUserAction(null);
    try {
      const detail = await api.getAdminUserDetail(userId);
      setUserDetail(detail);
      setEditUserForm({
        username: detail.user.username,
        email: detail.user.email,
        focusRealm: detail.user.focusRealm,
        bio: detail.user.bio,
        xp: detail.user.xp,
        dailyStreak: detail.user.dailyStreak,
        dailyGoalQuests: detail.user.dailyGoalQuests,
        role: detail.user.role,
      });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load user details.');
    } finally {
      setUserDetailLoading(false);
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    setQuestionsLoading(true);
    setWorkspaceError(null);
    try {
      const res = await api.getAdminQuestions({
        language: questionLangFilter,
        pool: questionPoolFilter,
        search: questionSearch,
      });
      setQuestions(res.questions);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load questions.');
    } finally {
      setQuestionsLoading(false);
    }
  }, [questionLangFilter, questionPoolFilter, questionSearch]);

  const loadDataAndAudit = useCallback(async () => {
    setDataLoading(true);
    setWorkspaceError(null);
    try {
      const [snipRes, auditRes] = await Promise.all([
        api.getAdminSnippets(snippetSearch),
        api.getAdminAuditLogs(100),
      ]);
      setSnippets(snipRes.snippets);
      setAuditLogs(auditRes.auditLogs);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load snippets and audit records.',
      );
    } finally {
      setDataLoading(false);
    }
  }, [snippetSearch]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (section === 'activities') {
      void loadActivities();
    } else if (section === 'users') {
      void loadUsers();
    } else if (section === 'questions') {
      void loadQuestions();
    } else if (section === 'data') {
      void loadDataAndAudit();
    }
  }, [section, loadActivities, loadUsers, loadQuestions, loadDataAndAudit]);

  useEffect(() => {
    if (section !== 'users' || !selectedUserId) return;
    void loadUserDetail(selectedUserId);
  }, [section, selectedUserId, loadUserDetail]);

  const handleRefreshAll = async () => {
    setBannerMessage(null);
    await loadOverview();
    if (section === 'activities') await loadActivities();
    if (section === 'users') {
      await loadUsers();
      if (selectedUserId) await loadUserDetail(selectedUserId);
    }
    if (section === 'questions') await loadQuestions();
    if (section === 'data') await loadDataAndAudit();
  };

  const handleExportJson = async () => {
    setExporting(true);
    setWorkspaceError(null);
    try {
      const bundle = await api.exportAdminDataBundle();
      const jsonStr = JSON.stringify(bundle, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `codexbase-admin-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setBannerMessage('Exported JSON snapshot of users, activities, questions, and snippets.');
      if (section === 'data') await loadDataAndAudit();
      await loadOverview();
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to export JSON bundle.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteActivity = async (activityId: string) => {
    setWorkspaceError(null);
    try {
      await api.deleteAdminActivity(activityId);
      setConfirmDeleteActivityId(null);
      setBannerMessage('Activity record deleted.');
      await Promise.all([loadActivities(), loadOverview()]);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to delete activity.');
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !editUserForm) return;
    setSavingUser(true);
    setWorkspaceError(null);
    setBannerMessage(null);
    try {
      const updated = await api.updateAdminUser(selectedUserId, editUserForm);
      setUserDetail(updated);
      setBannerMessage(`Saved changes for ${updated.user.username}.`);
      await Promise.all([loadUsers(), loadOverview()]);
      if (selectedUserId === currentUser.id) {
        onLearnerRefreshNeeded();
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update user.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUserRelic = async (relicSlug: string, currentlyUnlocked: boolean) => {
    if (!selectedUserId) return;
    setWorkspaceError(null);
    try {
      const updated = await api.toggleAdminUserRelic(
        selectedUserId,
        relicSlug,
        !currentlyUnlocked,
      );
      setUserDetail(updated);
      setBannerMessage(
        `${!currentlyUnlocked ? 'Granted' : 'Revoked'} trophy for ${updated.user.username}.`,
      );
      await Promise.all([loadUsers(), loadOverview()]);
      if (selectedUserId === currentUser.id) {
        onLearnerRefreshNeeded();
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update user trophy.');
    }
  };

  const handleResetUserProgress = async () => {
    if (!selectedUserId) return;
    setWorkspaceError(null);
    try {
      const updated = await api.resetAdminUserProgress(selectedUserId);
      setUserDetail(updated);
      setEditUserForm((prev) =>
        prev ? { ...prev, xp: updated.user.xp, dailyStreak: updated.user.dailyStreak } : prev,
      );
      setConfirmUserAction(null);
      setBannerMessage(`Reset learning progress for ${updated.user.username}.`);
      await Promise.all([loadUsers(), loadOverview()]);
      if (selectedUserId === currentUser.id) {
        onLearnerRefreshNeeded();
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to reset user progress.');
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUserId) return;
    setWorkspaceError(null);
    try {
      await api.deleteAdminUser(selectedUserId);
      setConfirmUserAction(null);
      setSelectedUserId(null);
      setUserDetail(null);
      setEditUserForm(null);
      setBannerMessage('User account deleted.');
      await Promise.all([loadUsers(), loadOverview()]);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to delete user.');
    }
  };

  const openNewQuestionForm = () => {
    const empty = createEmptyQuestionForm();
    setEditingQuestion({ ...empty, isNew: true });
    setWorkspaceError(null);
  };

  const openEditQuestionForm = (q: AdminQuestionSummary) => {
    setEditingQuestion({
      isNew: false,
      id: q.id,
      language: q.language,
      pool: q.pool,
      topic: q.topic,
      title: q.title,
      difficulty: q.difficulty,
      questionType: q.questionType,
      missionNumber: q.missionNumber ?? null,
      missionTitle: q.missionTitle ?? null,
      flagNumber: q.flagNumber ?? null,
      flagToken: q.flagToken ?? null,
      prompt: q.prompt,
      starterCode: q.starterCode,
      sampleCase: q.sampleCase,
      editorial: q.editorial,
      canonicalAnswer: q.canonicalAnswer,
      acceptedVariants: q.acceptedVariants,
      fullSolution: q.fullSolution,
      tapChips: q.tapChips,
      acceptedVariantsText: q.acceptedVariants.join('\n'),
      tapChipsText: (q.tapChips ?? []).join(', '),
    });
    setWorkspaceError(null);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;
    setSavingQuestion(true);
    setWorkspaceError(null);
    try {
      const payload: AdminQuestionUpsertInput = {
        id: editingQuestion.id?.trim() || undefined,
        language: editingQuestion.language,
        pool: editingQuestion.pool,
        topic: editingQuestion.topic,
        title: editingQuestion.title,
        difficulty: editingQuestion.difficulty,
        questionType: editingQuestion.questionType,
        missionNumber: editingQuestion.missionNumber ?? null,
        missionTitle: editingQuestion.missionTitle ?? null,
        flagNumber: editingQuestion.flagNumber ?? null,
        flagToken: editingQuestion.flagToken ?? null,
        prompt: editingQuestion.prompt,
        starterCode: editingQuestion.starterCode,
        sampleCase: editingQuestion.sampleCase,
        editorial: editingQuestion.editorial,
        canonicalAnswer: editingQuestion.canonicalAnswer,
        acceptedVariants: editingQuestion.acceptedVariantsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        fullSolution: editingQuestion.fullSolution || editingQuestion.canonicalAnswer,
        tapChips: editingQuestion.tapChipsText
          .split(',')
          .map((chip) => chip.trim())
          .filter(Boolean),
      };
      const res = await api.saveAdminQuestion(payload);
      setEditingQuestion(null);
      setBannerMessage(
        `${res.question.id} ${editingQuestion.isNew ? 'created' : 'updated'} cleanly.`,
      );
      await Promise.all([loadQuestions(), loadOverview()]);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to save question.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    setWorkspaceError(null);
    try {
      await api.deleteAdminQuestion(questionId);
      setConfirmDeleteQuestionId(null);
      setBannerMessage(`Deleted question ${questionId}.`);
      await Promise.all([loadQuestions(), loadOverview()]);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to delete question.');
    }
  };

  const handleDeleteSnippet = async (snippetId: string) => {
    setWorkspaceError(null);
    try {
      await api.deleteAdminSnippet(snippetId);
      setConfirmDeleteSnippetId(null);
      setBannerMessage('Deleted saved Python snippet.');
      await Promise.all([loadDataAndAudit(), loadOverview()]);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to delete snippet.');
    }
  };

  const handleRotatePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorkspaceError(null);
    setBannerMessage(null);
    setRotatingPasscode(true);
    try {
      await api.rotateAdminPasscode(currentPasscodeInput, newPasscodeInput);
      setCurrentPasscodeInput('');
      setNewPasscodeInput('');
      setBannerMessage('Workspace admin passcode rotated.');
      await loadDataAndAudit();
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to rotate admin passcode.');
    } finally {
      setRotatingPasscode(false);
    }
  };



  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      {/* Header & Breadcrumb */}
      <section className="flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#3F5859]/60">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Admin / Console
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-zinc-100">
            Activity Monitor &amp; Data Management
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#90A7A8]">
            Inspect live learner activity, manage student accounts and XP, and edit curriculum records in SQLite.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:border-[#90A7A8] dark:hover:bg-[#182528] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            data-testid="admin-export-json-btn"
            onClick={() => void handleExportJson()}
            disabled={exporting}
            className="tactile-press inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 dark:bg-[#C02042] dark:hover:bg-[#90132F] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {exporting ? 'Exporting...' : 'Export JSON'}
          </button>
        </div>
      </section>

      {bannerMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {bannerMessage}
          </span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            aria-label="Dismiss notification"
            className="text-emerald-700 hover:text-emerald-950 dark:text-emerald-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {workspaceError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900 dark:border-[#C02042]/55 dark:bg-[#340F15] dark:text-rose-100"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {workspaceError}
          </span>
          <button
            type="button"
            onClick={() => setWorkspaceError(null)}
            aria-label="Dismiss error"
            className="text-rose-700 hover:text-rose-950 dark:text-rose-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <section aria-label="Workspace Key Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
            Accounts
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
            {overview ? overview.learnerAccounts + overview.adminAccounts : '—'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
            {overview
              ? `${overview.adminAccounts} admin · ${overview.activeUsersToday} active today · ${overview.benchmarkRivals} rivals`
              : 'Loading...'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
            Logged Activities
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
            {overview ? overview.totalActivities : '—'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
            {overview
              ? `${overview.overallPassRatePct}% pass rate · ${overview.activitiesLast24h} in last 24h`
              : 'Loading...'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
            Curriculum Bank
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
            {overview ? overview.totalQuestions : '—'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
            {overview
              ? `${overview.lessonQuestions} lessons · ${overview.ctfQuestions} challenges · ${overview.bossQuestions} tests`
              : 'Loading...'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
            Saved Data &amp; Awards
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
            {overview ? overview.totalSnippets : '—'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
            {overview
              ? `snippets · ${overview.totalRelicsUnlocked} trophies · ${overview.totalCtfCaptures} CTF flags`
              : 'Loading...'}
          </p>
        </div>
      </section>

      {/* Main Split Workspace: Left Navigation Rail + Data Canvas */}
      <div className="grid gap-6 lg:grid-cols-[220px_1fr] items-start">
        <aside
          aria-label="Admin Sections"
          className="rounded-xl border border-zinc-200 bg-white p-2 flex flex-row flex-wrap lg:flex-col gap-1 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
        >
          {(
            [
              { id: 'activities', label: 'Activities', icon: Activity },
              { id: 'users', label: 'Users & Progress', icon: Users },
              { id: 'questions', label: 'Questions Bank', icon: BookOpen },
              { id: 'data', label: 'Snippets & Audit', icon: Database },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`admin-nav-${item.id}`}
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#D11936]/10 text-[#D11936] dark:bg-[#340F15] dark:text-[#E84366]'
                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:bg-[#10181A] dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        <main className="min-w-0 space-y-6">
          {/* =============================================================== */}
          {/* SECTION 1: ACTIVITIES MONITOR                                   */}
          {/* =============================================================== */}
          {section === 'activities' && (
            <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                    User &amp; Admin Activity Stream
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Monitor lesson submissions, final tests, challenge captures, and admin changes across accounts.
                  </p>
                </div>
                <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                  Showing {activities.length} records
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_180px_150px]">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-[#90A7A8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={activitySearch}
                    onChange={(e) => setActivitySearch(e.target.value)}
                    placeholder="Filter by student name, email, or action..."
                    aria-label="Filter activities"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-[#D11936] focus:bg-white focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                  />
                </div>

                <select
                  aria-label="Filter by activity kind"
                  value={activityKind}
                  onChange={(e) => setActivityKind(e.target.value as AdminActivityKind)}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100"
                >
                  <option value="all">All Activity Types</option>
                  <option value="mission">Lessons</option>
                  <option value="ctf">Challenges (CTF)</option>
                  <option value="boss">Final Tests</option>
                  <option value="adaptive">Smart Practice</option>
                  <option value="milestone">Milestones</option>
                  <option value="admin">Admin Audit</option>
                </select>

                <select
                  aria-label="Filter by outcome"
                  value={activityOutcome}
                  onChange={(e) => setActivityOutcome(e.target.value as AdminActivityOutcome)}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100"
                >
                  <option value="all">All Outcomes</option>
                  <option value="passed">Passed Only</option>
                  <option value="failed">Failed Attempts</option>
                </select>
              </div>

              {activitiesLoading ? (
                <CodeXShimmerSkeleton variant="workspace" />
              ) : activities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                  No activity entries match your current filter.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-[#3F5859]/55">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-[#3F5859]/55 dark:bg-[#0C1315] dark:text-[#90A7A8]">
                        <th className="px-3.5 py-2.5">When</th>
                        <th className="px-3.5 py-2.5">Account</th>
                        <th className="px-3.5 py-2.5">Type</th>
                        <th className="px-3.5 py-2.5">Activity</th>
                        <th className="px-3.5 py-2.5">Outcome</th>
                        <th className="px-3.5 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-[#3F5859]/40">
                      {activities.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-zinc-50/80 dark:hover:bg-[#10181A]/80"
                        >
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-zinc-500 whitespace-nowrap tabular-nums dark:text-[#90A7A8]">
                            {formatTimestamp(item.timestampMs)}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.username}
                            </div>
                            <div className="font-mono text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                              {item.email}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-[11px] uppercase text-zinc-600 whitespace-nowrap dark:text-[#90A7A8]">
                            {item.kind}
                          </td>
                          <td className="px-3.5 py-2.5 text-zinc-800 dark:text-[#E2ECEC] max-w-md">
                            {item.label}
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            {item.passed ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Passed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Attempt
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                            {item.source === 'user_activity' ? (
                              confirmDeleteActivityId === item.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteActivity(item.id)}
                                    className="rounded bg-[#D11936] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#E11D48] dark:bg-[#C02042] cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteActivityId(null)}
                                    className="rounded border border-zinc-300 px-2 py-1 text-[11px] font-medium text-zinc-700 dark:border-[#3F5859] dark:text-[#90A7A8] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Delete activity ${item.label}`}
                                  onClick={() => setConfirmDeleteActivityId(item.id)}
                                  className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:border-rose-300 hover:text-rose-700 dark:border-[#3F5859]/75 dark:text-[#90A7A8] dark:hover:border-[#C02042] dark:hover:text-[#E84366] cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  Remove
                                </button>
                              )
                            ) : (
                              <span className="font-mono text-[11px] text-zinc-400 dark:text-[#90A7A8]/60">
                                Audit
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* =============================================================== */}
          {/* SECTION 2: USERS & PROGRESS MANAGER                             */}
          {/* =============================================================== */}
          {section === 'users' && (
            <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr] items-start">
              <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                      Registered Accounts
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                      Select any account to edit XP, streaks, role, trophies, or reset/delete data.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                    {users.length} accounts
                  </span>
                </div>

                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-[#90A7A8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search by username, email, role, or track..."
                    aria-label="Search users"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-[#D11936] focus:bg-white focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                  />
                </div>

                {usersLoading ? (
                  <CodeXShimmerSkeleton variant="workspace" />
                ) : users.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                    No accounts matched your search.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-[#3F5859]/55">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-[#3F5859]/55 dark:bg-[#0C1315] dark:text-[#90A7A8]">
                          <th className="px-3.5 py-2.5">User</th>
                          <th className="px-3.5 py-2.5">Role</th>
                          <th className="px-3.5 py-2.5 text-right">XP</th>
                          <th className="px-3.5 py-2.5 text-right">Cleared</th>
                          <th className="px-3.5 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-[#3F5859]/40">
                        {users.map((u) => {
                          const selected = selectedUserId === u.id;
                          return (
                            <tr
                              key={u.id}
                              onClick={() => setSelectedUserId(u.id)}
                              className={`cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#D11936]/5 dark:bg-[#340F15]/60'
                                  : 'hover:bg-zinc-50 dark:hover:bg-[#10181A]'
                              }`}
                            >
                              <td className="px-3.5 py-2.5">
                                <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                                  {u.username}
                                  {u.id === currentUser.id && (
                                    <span className="ml-1.5 font-mono text-[10px] font-semibold text-[#D11936] dark:text-[#E84366]">
                                      (You)
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                                  {u.email}
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-[11px] uppercase whitespace-nowrap">
                                {u.role === 'admin' ? (
                                  <span className="font-semibold text-[#D11936] dark:text-[#E84366]">
                                    Admin
                                  </span>
                                ) : u.isBenchmarkRival ? (
                                  <span className="text-zinc-400 dark:text-[#90A7A8]/70">
                                    Rival
                                  </span>
                                ) : (
                                  <span className="text-zinc-600 dark:text-[#90A7A8]">Learner</span>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                                {u.xp.toLocaleString()}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono text-zinc-600 tabular-nums dark:text-[#90A7A8]">
                                {u.clearedQuestionsCount}
                              </td>
                              <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  data-testid={`admin-manage-user-${u.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedUserId(u.id);
                                  }}
                                  className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                    selected
                                      ? 'bg-[#D11936] text-white dark:bg-[#C02042]'
                                      : 'border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-[#3F5859] dark:text-[#E2ECEC] dark:hover:bg-[#182528]'
                                  }`}
                                >
                                  {selected ? 'Selected' : 'Manage'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Selected User Inspector & Editor */}
              <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] space-y-5">
                {userDetailLoading ? (
                  <CodeXShimmerSkeleton variant="cards" />
                ) : !userDetail || !editUserForm ? (
                  <p className="text-sm text-zinc-500 dark:text-[#90A7A8]">
                    Select a user from the table to inspect and manage their data.
                  </p>
                ) : (
                  <>
                    <div className="border-b border-zinc-200 pb-4 dark:border-[#3F5859]/55">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
                            Account Inspector · Lvl {userDetail.user.level}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                            {userDetail.user.username}
                          </h3>
                        </div>
                        <span className="font-mono text-xs text-zinc-500 tabular-nums whitespace-nowrap shrink-0 dark:text-[#90A7A8]">
                          Joined {formatIsoDate(userDetail.user.createdAt)}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-center dark:border-[#3F5859]/45 dark:bg-[#0C1315]">
                        <div>
                          <div className="font-mono text-sm font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                            {userDetail.progressStats.accuracyPct}%
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                            Accuracy
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-sm font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                            {userDetail.user.ctfFlagsCount}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                            Flags
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-sm font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                            {userDetail.snippets.length}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                            Snippets
                          </div>
                        </div>
                      </div>
                    </div>

                    <form onSubmit={handleSaveUser} className="space-y-3.5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                            Display Name
                          </label>
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={40}
                            value={editUserForm.username}
                            onChange={(e) =>
                              setEditUserForm((prev) =>
                                prev ? { ...prev, username: e.target.value } : prev,
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                            Role
                          </label>
                          <select
                            value={editUserForm.role}
                            disabled={userDetail.user.isBenchmarkRival}
                            onChange={(e) =>
                              setEditUserForm((prev) =>
                                prev ? { ...prev, role: e.target.value as UserRole } : prev,
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none disabled:opacity-50 dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                          >
                            <option value="learner">Learner</option>
                            <option value="admin">Admin</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                          Email
                        </label>
                        <input
                          type="email"
                          required
                          value={editUserForm.email}
                          onChange={(e) =>
                            setEditUserForm((prev) =>
                              prev ? { ...prev, email: e.target.value } : prev,
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                            XP
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={10000000}
                            data-testid="admin-edit-user-xp"
                            value={editUserForm.xp}
                            onChange={(e) =>
                              setEditUserForm((prev) =>
                                prev ? { ...prev, xp: Number(e.target.value) || 0 } : prev,
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-950 tabular-nums focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                            Streak (d)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={3650}
                            value={editUserForm.dailyStreak}
                            onChange={(e) =>
                              setEditUserForm((prev) =>
                                prev
                                  ? { ...prev, dailyStreak: Number(e.target.value) || 0 }
                                  : prev,
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-950 tabular-nums focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                            Goal / Day
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={editUserForm.dailyGoalQuests}
                            onChange={(e) =>
                              setEditUserForm((prev) =>
                                prev
                                  ? { ...prev, dailyGoalQuests: Number(e.target.value) || 3 }
                                  : prev,
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-950 tabular-nums focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                          Learning Track
                        </label>
                        <input
                          type="text"
                          required
                          value={editUserForm.focusRealm}
                          onChange={(e) =>
                            setEditUserForm((prev) =>
                              prev ? { ...prev, focusRealm: e.target.value } : prev,
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                        />
                      </div>

                      <button
                        type="submit"
                        data-testid="admin-save-user-btn"
                        disabled={savingUser}
                        className="tactile-press w-full rounded-lg bg-[#D11936] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 dark:bg-[#C02042] dark:hover:bg-[#90132F] cursor-pointer"
                      >
                        {savingUser ? 'Saving...' : 'Save Account Changes'}
                      </button>
                    </form>

                    {/* 3D Trophy Grants */}
                    <div className="border-t border-zinc-200 pt-4 dark:border-[#3F5859]/55">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        <Trophy className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" />
                        3D Trophy Access
                      </p>
                      <div className="mt-2.5 space-y-2">
                        {MVP_RELICS.map((relic) => {
                          const unlocked = userDetail.unlockedRelics.some(
                            (r) => r.slug === relic.slug,
                          );
                          return (
                            <div
                              key={relic.slug}
                              className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-[#3F5859]/45 dark:bg-[#0C1315]"
                            >
                              <div>
                                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                  {relic.name}
                                </div>
                                <div className="font-mono text-[10px] text-zinc-500 dark:text-[#90A7A8]">
                                  {relic.rarity}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleToggleUserRelic(relic.slug, unlocked)}
                                className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                  unlocked
                                    ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : 'border border-zinc-300 bg-white text-zinc-700 hover:border-[#D11936] hover:text-[#D11936] dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:border-[#C02042]'
                                }`}
                              >
                                {unlocked ? 'Unlocked · Revoke' : 'Grant Trophy'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Account Reset / Delete Actions */}
                    <div className="border-t border-zinc-200 pt-4 dark:border-[#3F5859]/55 space-y-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
                        Data Reset &amp; Removal
                      </p>

                      {confirmUserAction === 'reset' ? (
                        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 space-y-2">
                          <p>
                            Reset all XP, streaks, cleared lessons, trophies, and snippets for{' '}
                            <strong>{userDetail.user.username}</strong>?
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleResetUserProgress()}
                              className="rounded bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                            >
                              Confirm Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmUserAction(null)}
                              className="rounded border border-amber-400 px-3 py-1.5 text-xs font-medium cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : confirmUserAction === 'delete' ? (
                        <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900 dark:border-[#C02042]/60 dark:bg-[#340F15] dark:text-rose-100 space-y-2">
                          <p>
                            Permanently delete <strong>{userDetail.user.email}</strong> and all of
                            their records?
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleDeleteUser()}
                              className="rounded bg-[#D11936] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E11D48] dark:bg-[#C02042] cursor-pointer"
                            >
                              Delete Account
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmUserAction(null)}
                              className="rounded border border-rose-300 px-3 py-1.5 text-xs font-medium dark:border-[#3F5859] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmUserAction('reset')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:bg-[#182528] cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Reset Progress
                          </button>
                          <button
                            type="button"
                            disabled={userDetail.user.id === currentUser.id}
                            onClick={() => setConfirmUserAction('delete')}
                            title={
                              userDetail.user.id === currentUser.id
                                ? 'You cannot delete your own active account'
                                : 'Delete account'
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40 dark:border-[#C02042]/60 dark:text-[#E84366] dark:hover:bg-[#340F15] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete Account
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {/* =============================================================== */}
          {/* SECTION 3: CURRICULUM QUESTIONS CRUD                            */}
          {/* =============================================================== */}
          {section === 'questions' && (
            <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                    Curriculum &amp; Challenges Bank
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Create new coding questions or update existing lessons, smart practice drills, and challenges.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="admin-new-question-btn"
                  onClick={openNewQuestionForm}
                  className="tactile-press inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] dark:bg-[#C02042] dark:hover:bg-[#90132F] cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Question
                </button>
              </div>

              {editingQuestion && (
                <form
                  onSubmit={handleSaveQuestion}
                  className="rounded-xl border border-[#D11936]/35 bg-zinc-50 p-5 space-y-4 dark:border-[#C02042]/55 dark:bg-[#0C1315]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-[#3F5859]/50">
                    <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                      {editingQuestion.isNew
                        ? 'Create New Question'
                        : `Editing Question: ${editingQuestion.id}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingQuestion(null)}
                      aria-label="Close question editor"
                      className="rounded p-1 text-zinc-500 hover:text-zinc-900 dark:text-[#90A7A8] dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Question ID (optional)
                      </label>
                      <input
                        type="text"
                        disabled={!editingQuestion.isNew}
                        value={editingQuestion.id ?? ''}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, id: e.target.value } : prev,
                          )
                        }
                        placeholder="Auto-generated if blank"
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs text-zinc-950 disabled:opacity-60 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Language
                      </label>
                      <select
                        value={editingQuestion.language}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, language: e.target.value as LanguageSlug } : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      >
                        {LANGUAGE_TRACKS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Pool
                      </label>
                      <select
                        value={editingQuestion.pool}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, pool: e.target.value as QuestionPool } : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      >
                        {QUESTION_POOLS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Difficulty
                      </label>
                      <select
                        value={editingQuestion.difficulty}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev
                              ? { ...prev, difficulty: Number(e.target.value) as DifficultyTier }
                              : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      >
                        <option value={1}>1 · Easy</option>
                        <option value={2}>2 · Medium</option>
                        <option value={3}>3 · Hard</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        data-testid="admin-question-title-input"
                        value={editingQuestion.title}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, title: e.target.value } : prev,
                          )
                        }
                        placeholder="e.g., Double Every Value"
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Topic
                      </label>
                      <input
                        type="text"
                        required
                        value={editingQuestion.topic}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, topic: e.target.value } : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Question Type
                      </label>
                      <select
                        value={editingQuestion.questionType}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev
                              ? { ...prev, questionType: e.target.value as QuestionType }
                              : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      >
                        <option value="fill_in">Fill-in Blank</option>
                        <option value="algorithmic">Algorithmic</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                      Prompt
                    </label>
                    <textarea
                      required
                      rows={3}
                      data-testid="admin-question-prompt-input"
                      value={editingQuestion.prompt}
                      onChange={(e) =>
                        setEditingQuestion((prev) =>
                          prev ? { ...prev, prompt: e.target.value } : prev,
                        )
                      }
                      placeholder="Describe the coding task clearly..."
                      className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Starter Code
                      </label>
                      <textarea
                        rows={3}
                        value={editingQuestion.starterCode}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, starterCode: e.target.value } : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Canonical Answer (exact graded target)
                      </label>
                      <textarea
                        required
                        rows={3}
                        data-testid="admin-question-answer-input"
                        value={editingQuestion.canonicalAnswer}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, canonicalAnswer: e.target.value } : prev,
                          )
                        }
                        placeholder="e.g., [x * 2 for x in nums]"
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Accepted Variants (one per line)
                      </label>
                      <textarea
                        rows={2}
                        value={editingQuestion.acceptedVariantsText}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, acceptedVariantsText: e.target.value } : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Tap-to-Fill Chips (comma-separated, optional)
                      </label>
                      <input
                        type="text"
                        value={editingQuestion.tapChipsText}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, tapChipsText: e.target.value } : prev,
                          )
                        }
                        placeholder="x * 2, for x in nums"
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Sample Case
                      </label>
                      <input
                        type="text"
                        value={editingQuestion.sampleCase}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, sampleCase: e.target.value } : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Editorial Hint
                      </label>
                      <input
                        type="text"
                        value={editingQuestion.editorial}
                        onChange={(e) =>
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, editorial: e.target.value } : prev,
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingQuestion(null)}
                      className="rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-[#3F5859] dark:text-[#90A7A8] dark:hover:bg-[#182528] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      data-testid="admin-save-question-btn"
                      disabled={savingQuestion}
                      className="tactile-press rounded-lg bg-[#D11936] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 dark:bg-[#C02042] dark:hover:bg-[#90132F] cursor-pointer"
                    >
                      {savingQuestion ? 'Saving...' : 'Save Question'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid gap-3 sm:grid-cols-[1fr_160px_180px]">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-[#90A7A8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={questionSearch}
                    onChange={(e) => setQuestionSearch(e.target.value)}
                    placeholder="Search by question ID, title, topic, or prompt..."
                    aria-label="Search questions"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-[#D11936] focus:bg-white focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                  />
                </div>
                <select
                  aria-label="Filter questions by language"
                  value={questionLangFilter}
                  onChange={(e) =>
                    setQuestionLangFilter(e.target.value as LanguageSlug | 'all')
                  }
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100"
                >
                  <option value="all">All Languages</option>
                  {LANGUAGE_TRACKS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter questions by pool"
                  value={questionPoolFilter}
                  onChange={(e) =>
                    setQuestionPoolFilter(e.target.value as QuestionPool | 'all')
                  }
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100"
                >
                  <option value="all">All Pools</option>
                  {QUESTION_POOLS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              {questionsLoading ? (
                <CodeXShimmerSkeleton variant="workspace" />
              ) : questions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                  No questions matched your filter criteria.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-[#3F5859]/55">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-[#3F5859]/55 dark:bg-[#0C1315] dark:text-[#90A7A8]">
                        <th className="px-3.5 py-2.5">ID</th>
                        <th className="px-3.5 py-2.5">Title &amp; Topic</th>
                        <th className="px-3.5 py-2.5">Track / Pool</th>
                        <th className="px-3.5 py-2.5 text-right">Attempts</th>
                        <th className="px-3.5 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-[#3F5859]/40">
                      {questions.map((q) => (
                        <tr key={q.id} className="hover:bg-zinc-50/80 dark:hover:bg-[#10181A]/80">
                          <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold text-zinc-700 whitespace-nowrap dark:text-[#E2ECEC]">
                            {q.id}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {q.title}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                              {q.topic} · Tier {q.difficulty}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-[11px] text-zinc-600 whitespace-nowrap dark:text-[#90A7A8]">
                            {q.language} / {q.pool}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-zinc-600 whitespace-nowrap tabular-nums dark:text-[#90A7A8]">
                            {q.passCount} / {q.attemptCount}
                          </td>
                          <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                            {confirmDeleteQuestionId === q.id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteQuestion(q.id)}
                                  className="rounded bg-[#D11936] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#E11D48] dark:bg-[#C02042] cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteQuestionId(null)}
                                  className="rounded border border-zinc-300 px-2 py-1 text-[11px] font-medium text-zinc-700 dark:border-[#3F5859] dark:text-[#90A7A8] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditQuestionForm(q)}
                                  className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-[#3F5859]/75 dark:text-[#E2ECEC] dark:hover:bg-[#182528] cursor-pointer"
                                >
                                  <Edit3 className="h-3 w-3" aria-hidden="true" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteQuestionId(q.id)}
                                  className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:border-rose-300 hover:text-rose-700 dark:border-[#3F5859]/75 dark:text-[#90A7A8] dark:hover:border-[#C02042] dark:hover:text-[#E84366] cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  Delete
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* =============================================================== */}
          {/* SECTION 4: PYTHON SNIPPETS & ADMIN AUDIT TRAIL                  */}
          {/* =============================================================== */}
          {section === 'data' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                      <Code2 className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" />
                      Saved Python Lab Snippets
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                      Inspect or remove user-saved scripts in the Python Lab database.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                    {snippets.length} snippets
                  </span>
                </div>

                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-[#90A7A8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={snippetSearch}
                    onChange={(e) => setSnippetSearch(e.target.value)}
                    placeholder="Filter snippets by title, owner, or code..."
                    aria-label="Filter saved Python snippets"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-[#D11936] focus:bg-white focus:outline-none dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                  />
                </div>

                {dataLoading ? (
                  <CodeXShimmerSkeleton variant="workspace" />
                ) : snippets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                    No saved Python snippets found.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {snippets.map((snip) => {
                      const expanded = expandedSnippetId === snip.id;
                      return (
                        <div
                          key={snip.id}
                          className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-[#3F5859]/50 dark:bg-[#0C1315]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                                {snip.title}
                              </div>
                              <div className="font-mono text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                                {snip.username} ({snip.email}) · Updated {formatIsoDate(snip.updatedAt)}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSnippetId(expanded ? null : snip.id)
                                }
                                className="rounded border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#E2ECEC] cursor-pointer"
                              >
                                {expanded ? 'Hide Code' : 'View Code'}
                              </button>
                              {confirmDeleteSnippetId === snip.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteSnippet(snip.id)}
                                    className="rounded bg-[#D11936] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#C02042] cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSnippetId(null)}
                                    className="rounded border border-zinc-300 px-2 py-1 text-[11px] font-medium text-zinc-700 dark:border-[#3F5859] dark:text-[#90A7A8] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSnippetId(snip.id)}
                                  className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#E84366] cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>

                          {expanded && (
                            <pre className="mt-3 overflow-x-auto rounded-lg border border-zinc-200 bg-white p-3 font-mono text-[11px] text-zinc-800 dark:border-[#3F5859]/50 dark:bg-[#020103] dark:text-[#E2ECEC]">
                              {snip.code}
                            </pre>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] space-y-4">
                <div>
                  <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                    <KeyRound className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" />
                    Admin Passcode Rotation
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                    {usesEnvPasscode
                      ? 'This workspace uses the server ADMIN_PASSCODE secret. Change ADMIN_PASSCODE in Settings -> Secrets to rotate it immediately.'
                      : 'Change the workspace admin passcode anytime if you suspect someone else knows it.'}
                  </p>
                </div>

                {!usesEnvPasscode && (
                  <form onSubmit={handleRotatePasscode} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        Current Passcode
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={currentPasscodeInput}
                        onChange={(e) => setCurrentPasscodeInput(e.target.value)}
                        placeholder="Current passcode"
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#90A7A8]">
                        New Passcode (min 6 chars)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPasscodeInput}
                        onChange={(e) => setNewPasscodeInput(e.target.value)}
                        placeholder="New strong passcode"
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={
                        rotatingPasscode ||
                        currentPasscodeInput.trim().length < 6 ||
                        newPasscodeInput.trim().length < 6
                      }
                      className="tactile-press rounded-lg bg-[#D11936] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 dark:bg-[#C02042] dark:hover:bg-[#90132F] cursor-pointer whitespace-nowrap"
                    >
                      {rotatingPasscode ? 'Updating...' : 'Update Passcode'}
                    </button>
                  </form>
                )}
              </section>

              <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                    Admin Audit Log
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Immutable trail of administrative updates, failed unlock attempts, resets, deletions, and data exports.
                  </p>
                </div>

                {dataLoading ? (
                  <CodeXShimmerSkeleton variant="workspace" />
                ) : auditLogs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                    No administrative actions recorded yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-[#3F5859]/55">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-[#3F5859]/55 dark:bg-[#0C1315] dark:text-[#90A7A8]">
                          <th className="px-3.5 py-2.5">When</th>
                          <th className="px-3.5 py-2.5">Admin</th>
                          <th className="px-3.5 py-2.5">Action</th>
                          <th className="px-3.5 py-2.5">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-[#3F5859]/40">
                        {auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-zinc-50/80 dark:hover:bg-[#10181A]/80">
                            <td className="px-3.5 py-2.5 font-mono text-[11px] text-zinc-500 whitespace-nowrap tabular-nums dark:text-[#90A7A8]">
                              {formatTimestamp(log.timestampMs)}
                            </td>
                            <td className="px-3.5 py-2.5 font-semibold text-zinc-900 whitespace-nowrap dark:text-zinc-100">
                              {log.adminUsername}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#D11936] whitespace-nowrap dark:text-[#E84366]">
                              {log.action}
                            </td>
                            <td className="px-3.5 py-2.5 text-zinc-700 dark:text-[#E2ECEC]">
                              {log.detail}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
