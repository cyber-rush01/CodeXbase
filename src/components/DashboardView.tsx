import { ArrowRight, Award, Camera, CheckCircle2, Edit3, Flame, Lock, LogOut, Shield, SlidersHorizontal, Target, Trash2, Trophy, Upload, User, XCircle } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { computeLearnerAchievements } from '../core/achievements';
import { ALL_CURRICULUM_QUESTIONS, LANGUAGE_TRACKS, MVP_RELICS } from '../core/curriculumData';
import { resolveFeaturedRelicState } from '../core/featuredRelic';
import { isSafeAvatarDataUrl, prepareLocalAvatarImage } from '../core/profileAvatar';
import { formatDifficultyLabel, formatStudentRankLabel } from '../core/studentLabels';
import type { LanguageProgressStat, LanguageSlug, LearnerStateSnapshot } from '../core/types';
import { api } from './api';
import { FeaturedRelicSection } from './FeaturedRelicSection';
import { LanguageMasteryChart } from './LanguageMasteryChart';
import { LanguageMasteryRings } from './LanguageMasteryRings';
import {
  AnimatedCounter,
  AnimatedProgressBar,
  AnimatedRevealCard,
  CelebrationBurst,
  InlineSpinner,
  KineticGridBackdrop,
  MagneticWrapper,
  PointerParallaxLayer,
  ScrambleText,
  ScrollRevealSection,
  SpotlightCard,
} from './MotionPrimitives';
import type { AppTab } from './TopNav';
import { RankProgressionSection } from './RankProgressionSection';
import { RelicImage } from './RelicImage';
import { SkillBadgesSection } from './SkillBadgesSection';

interface DashboardViewProps {
  learner: LearnerStateSnapshot;
  initialFocusSection?: 'top' | 'rank-progression';
  onLearnerUpdated: (next: LearnerStateSnapshot) => void;
  onNavigateTab: (tab: AppTab) => void;
  onPracticeLanguage?: (language: LanguageSlug, questionId?: string) => void;
  onLogout?: () => void;
}

const SHORT_LABEL_MAP: Record<LanguageSlug, string> = {
  python: 'Python',
  sql: 'SQL',
  html_css: 'HTML & CSS',
  javascript: 'JS',
};

export function DashboardView({
  learner,
  initialFocusSection = 'top',
  onLearnerUpdated,
  onNavigateTab,
  onPracticeLanguage,
  onLogout,
}: DashboardViewProps) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (initialFocusSection !== 'rank-progression') return;
    const timer = window.setTimeout(() => {
      document
        .getElementById('rank-progression')
        ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [initialFocusSection, reducedMotion]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [missionLangFilter, setMissionLangFilter] = useState<LanguageSlug>('python');
  const [topicLangFilter, setTopicLangFilter] = useState<'all' | LanguageSlug>('all');
  const [usernameInput, setUsernameInput] = useState(learner.username);
  const [focusRealmInput, setFocusRealmInput] = useState(learner.focusRealm);
  const [dailyGoalInput, setDailyGoalInput] = useState(String(learner.dailyGoalQuests));
  const [bioInput, setBioInput] = useState(learner.bio);
  const [avatarDraft, setAvatarDraft] = useState<string | null>(learner.avatarUrl ?? null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarDraftFileInputRef = useRef<HTMLInputElement | null>(null);

  const clearedSet = useMemo(
    () => new Set(learner.clearedQuestionIds),
    [learner.clearedQuestionIds],
  );

  const lessonQuestions = useMemo(
    () => ALL_CURRICULUM_QUESTIONS.filter((q) => q.pool === 'lesson'),
    [],
  );

  const totalLessonsCleared = useMemo(
    () => lessonQuestions.filter((q) => clearedSet.has(q.id)).length,
    [lessonQuestions, clearedSet],
  );

  const languageStats: LanguageProgressStat[] = useMemo(() => {
    if (learner.languageStats && learner.languageStats.length > 0) {
      return learner.languageStats;
    }
    return LANGUAGE_TRACKS.map((track) => {
      const items = lessonQuestions.filter((q) => q.language === track.id);
      const streakInfo = learner.languageStreaks?.[track.id];
      return {
        language: track.id,
        label: track.label,
        shortLabel: track.shortLabel,
        realmName: track.realmName,
        totalLessons: items.length,
        clearedLessons: items.filter((q) => clearedSet.has(q.id)).length,
        dailyStreak: streakInfo?.dailyStreak ?? 0,
        lastActiveDate: streakInfo?.lastActiveDate ?? null,
      };
    });
  }, [learner.languageStats, learner.languageStreaks, lessonQuestions, clearedSet]);

  const missionProgress = useMemo(() => {
    const byMission = new Map<number, { title: string; total: number; cleared: number }>();
    for (const q of lessonQuestions) {
      if (q.language !== missionLangFilter) continue;
      const mNum = q.missionNumber || 1;
      if (!byMission.has(mNum)) {
        byMission.set(mNum, {
          title: q.missionTitle || `Mission ${mNum}`,
          total: 0,
          cleared: 0,
        });
      }
      const entry = byMission.get(mNum)!;
      entry.total += 1;
      if (clearedSet.has(q.id)) {
        entry.cleared += 1;
      }
    }
    return Array.from(byMission.entries()).sort((a, b) => a[0] - b[0]);
  }, [lessonQuestions, clearedSet, missionLangFilter]);

  const activeSubjectTotals = useMemo(() => {
    let total = 0;
    let cleared = 0;
    for (const [, entry] of missionProgress) {
      total += entry.total;
      cleared += entry.cleared;
    }
    const pct = total > 0 ? Math.round((cleared / total) * 100) : 0;
    return { total, cleared, pct };
  }, [missionProgress]);

  const filteredTopics = useMemo(
    () =>
      topicLangFilter === 'all'
        ? learner.topicMastery
        : learner.topicMastery.filter((t) => t.language === topicLangFilter),
    [learner.topicMastery, topicLangFilter],
  );

  const unlockedRelicDefs = useMemo(() => {
    const ownedSlugs = new Set(learner.unlockedRelics.map((u) => u.slug));
    return MVP_RELICS.filter((r) => ownedSlugs.has(r.slug));
  }, [learner.unlockedRelics]);

  const featuredRelicState = useMemo(
    () =>
      resolveFeaturedRelicState(
        MVP_RELICS,
        learner.unlockedRelics,
        learner.featuredRelicSlug,
      ),
    [learner.unlockedRelics, learner.featuredRelicSlug],
  );

  const achievements = useMemo(
    () =>
      computeLearnerAchievements({
        topicMastery: learner.topicMastery,
        recentActivity: learner.recentActivity,
      }),
    [learner.topicMastery, learner.recentActivity],
  );

  const xpIntoLevel = learner.xp % 250;
  const xpProgressPct = Math.round((xpIntoLevel / 250) * 100);
  const dailyGoalPct = Math.min(
    100,
    Math.round((learner.todayCompletedCount / Math.max(1, learner.dailyGoalQuests)) * 100),
  );
  const milestoneTarget = Math.max(1, learner.dailyMilestoneTarget || learner.dailyGoalQuests);
  const milestoneCompleted = Math.min(learner.todayCompletedCount, milestoneTarget);
  const milestonePct = Math.min(100, Math.round((milestoneCompleted / milestoneTarget) * 100));
  const milestoneRemaining = Math.max(0, milestoneTarget - learner.todayCompletedCount);

  const initials = learner.username
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'SG';

  const openEditor = () => {
    setUsernameInput(learner.username);
    setFocusRealmInput(learner.focusRealm);
    setDailyGoalInput(String(learner.dailyGoalQuests));
    setBioInput(learner.bio);
    setAvatarDraft(learner.avatarUrl ?? null);
    setProfileError(null);
    setProfileSavedNotice(null);
    setEditingProfile(true);
  };

  const activeAvatarUrl = isSafeAvatarDataUrl(learner.avatarUrl) ? learner.avatarUrl : null;
  const draftAvatarUrl = isSafeAvatarDataUrl(avatarDraft) ? avatarDraft : null;

  const handleQuickAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    setProfileError(null);
    setProfileSavedNotice(null);
    try {
      const prepared = await prepareLocalAvatarImage(file);
      const updated = await api.updateProfile({ avatarUrl: prepared });
      onLearnerUpdated(updated);
      setAvatarDraft(updated.avatarUrl ?? null);
      setProfileSavedNotice('Profile photo updated.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleDraftAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    setProfileError(null);
    try {
      const prepared = await prepareLocalAvatarImage(file);
      setAvatarDraft(prepared);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to read photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = usernameInput.trim();
    if (!trimmedName) {
      setProfileError('Display name cannot be empty.');
      return;
    }
    const parsedGoal = Number(dailyGoalInput);
    if (!Number.isFinite(parsedGoal) || parsedGoal < 1 || parsedGoal > 10) {
      setProfileError('Daily goal must be between 1 and 10 quests.');
      return;
    }

    setSaving(true);
    setProfileError(null);
    try {
      const avatarChanged = (avatarDraft ?? null) !== (learner.avatarUrl ?? null);
      const updated = await api.updateProfile({
        username: trimmedName,
        focusRealm: focusRealmInput.trim() || 'Python Storm Realm',
        bio: bioInput.trim(),
        dailyGoalQuests: parsedGoal,
        ...(avatarChanged ? { avatarUrl: avatarDraft ?? null } : {}),
      });
      onLearnerUpdated(updated);
      setEditingProfile(false);
      setProfileSavedNotice('Profile updated.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 space-y-8 sm:space-y-10">
      {/* User Profile Card */}
      <section
        aria-labelledby="profile-heading"
        className="group relative overflow-hidden rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        <PointerParallaxLayer strengthPx={8} className="pointer-events-none absolute inset-0">
          <KineticGridBackdrop />
        </PointerParallaxLayer>
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="relative shrink-0">
              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleQuickAvatarChange}
                className="sr-only"
                aria-label="Upload profile photo from device"
              />
              <button
                type="button"
                onClick={() => avatarFileInputRef.current?.click()}
                disabled={uploadingAvatar}
                title="Change profile photo"
                aria-label="Change profile photo"
                className="group/avatar relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/80 bg-[#141418] font-display text-base sm:text-lg font-bold text-white transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D11936] dark:border-[#3F5859] dark:bg-[#C02042] cursor-pointer disabled:opacity-60"
              >
                {activeAvatarUrl ? (
                  <img
                    src={activeAvatarUrl}
                    alt={`${learner.username} profile photo`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover/avatar:opacity-100">
                  {uploadingAvatar ? (
                    <InlineSpinner />
                  ) : (
                    <Camera className="h-4 w-4 text-white" aria-hidden="true" />
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => avatarFileInputRef.current?.click()}
                disabled={uploadingAvatar}
                aria-label="Choose local photo"
                className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white bg-zinc-900 text-white shadow-sm transition-colors hover:bg-[#D11936] dark:border-[#080D0F] dark:bg-[#10181A] dark:hover:bg-[#C02042] cursor-pointer disabled:opacity-60"
              >
                <Camera className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#D11936] dark:text-[#E84366]">
                <ScrambleText
                  text={`${formatStudentRankLabel(learner.rankTitle)} · ${learner.focusRealm}${
                    learner.skillProfile ? ` · ${learner.skillProfile.skillLabel}` : ''
                  }`}
                />
              </p>
              <h1 id="profile-heading" className="mt-1 truncate font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                {learner.username}
              </h1>
              {learner.email && (
                <p className="mt-0.5 truncate font-mono text-xs text-zinc-500 dark:text-[#90A7A8]">
                  Signed in as {learner.email}
                </p>
              )}
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-[#C8D5D6]">
                {learner.bio}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('leaderboard')}
              className="tactile-press inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
            >
              <Trophy className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" />
              Leaderboard
            </button>
            {!editingProfile && (
              <button
                type="button"
                onClick={openEditor}
                className="tactile-press inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Profile
              </button>
            )}
            <MagneticWrapper pullPx={4}>
              <button
                type="button"
                onClick={() => onNavigateTab('missions')}
                className="tactile-press btn-sheen group/cta inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] cursor-pointer"
              >
                Go to Lessons
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
              </button>
            </MagneticWrapper>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:bg-[#182528] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>

        {/* Featured Relic Profile Showcase */}
        {featuredRelicState.featuredRelic ? (
          <div
            data-testid="profile-featured-relic"
            className="relative z-10 mt-5 flex flex-col gap-3 rounded-xl border border-[#D11936]/30 bg-zinc-50/90 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#C02042]/35 dark:bg-[#0C1315]/90"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-800/70 bg-[#09090B] dark:bg-[#020103]">
                <RelicImage
                  src={featuredRelicState.featuredRelic.imageUrl}
                  alt={`${featuredRelicState.featuredRelic.name} featured trophy`}
                  name={featuredRelicState.featuredRelic.name}
                />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D11936] dark:text-[#E84366]">
                  Featured Relic · {featuredRelicState.featuredRelic.rarity} · Tier{' '}
                  {featuredRelicState.featuredRelic.tier}
                </p>
                <p className="mt-0.5 truncate font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {featuredRelicState.featuredRelic.name}
                </p>
                <p className="truncate text-xs text-zinc-600 dark:text-[#90A7A8]">
                  Lesson Bonus: {featuredRelicState.featuredRelic.skillName}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('relics')}
                className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#05090A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
              >
                Inspect 3D
              </button>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('featured-relic-selector')
                    ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
                }
                className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#05090A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
        ) : featuredRelicState.unlockedCount > 0 ? (
          <div
            data-testid="profile-featured-relic-empty"
            className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-4 py-3 text-xs dark:border-[#3F5859]/75 dark:bg-[#10181A]/80"
          >
            <span className="text-zinc-600 dark:text-[#C8D5D6]">
              You have{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {featuredRelicState.unlockedCount} unlocked{' '}
                {featuredRelicState.unlockedCount === 1 ? 'Relic' : 'Relics'}
              </span>{' '}
              ready to feature on your profile.
            </span>
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('featured-relic-selector')
                  ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
              }
              className="font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
            >
              Choose Featured Relic
            </button>
          </div>
        ) : null}

        {profileSavedNotice && !editingProfile && (
          <p role="status" className="relative z-10 mt-3 text-xs font-medium text-[#059669] dark:text-emerald-400">
            {profileSavedNotice}
          </p>
        )}

        {profileError && !editingProfile && (
          <p role="alert" className="relative z-10 mt-3 text-xs font-medium text-red-600 dark:text-red-400">
            {profileError}
          </p>
        )}

        <AnimatePresence initial={false}>
          {editingProfile && (
            <motion.form
              initial={reducedMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleSaveProfile}
              className="relative z-10 overflow-hidden mt-6 border-t border-zinc-100 pt-5 space-y-4 dark:border-[#3F5859]/60"
            >
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-[#3F5859]/60 dark:bg-[#10181A]/60">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-[#141418] font-display text-base font-bold text-white dark:border-[#3F5859] dark:bg-[#C02042]">
                  {draftAvatarUrl ? (
                    <img
                      src={draftAvatarUrl}
                      alt="Profile photo preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Profile Photo
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Upload a local PNG, JPG, or WebP image (up to 5 MB). Automatically cropped to a square.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={avatarDraftFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleDraftAvatarChange}
                    className="sr-only"
                    aria-label="Choose profile photo file"
                  />
                  <button
                    type="button"
                    onClick={() => avatarDraftFileInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#080D0F] dark:text-zinc-100 dark:hover:bg-[#182528] cursor-pointer disabled:opacity-60"
                  >
                    {uploadingAvatar ? <InlineSpinner /> : <Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                    {draftAvatarUrl ? 'Change Photo' : 'Choose Image'}
                  </button>
                  {draftAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarDraft(null)}
                      disabled={uploadingAvatar}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-[#3F5859] dark:bg-[#080D0F] dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="profile-username" className="block text-xs font-medium text-zinc-700 dark:text-[#C8D5D6]">
                    Display Name
                  </label>
                  <input
                    id="profile-username"
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:focus:border-[#C02042]"
                  />
                </div>
                <div>
                  <label htmlFor="profile-realm" className="block text-xs font-medium text-zinc-700 dark:text-[#C8D5D6]">
                    Main Coding Subject
                  </label>
                  <select
                    id="profile-realm"
                    value={focusRealmInput}
                    onChange={(e) => setFocusRealmInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:focus:border-[#C02042]"
                  >
                    <option value="Full-Stack 4-Language Track">All 4 Languages (Python, SQL, HTML &amp; JS)</option>
                    <option value="Python Storm Realm">Python</option>
                    <option value="SQL Data Citadel">SQL Databases</option>
                    <option value="HTML & CSS Forge">HTML &amp; CSS Web Design</option>
                    <option value="JS Event Horizon">JavaScript</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="profile-daily-goal" className="block text-xs font-medium text-zinc-700 dark:text-[#C8D5D6]">
                    Daily Lesson Goal (1–10)
                  </label>
                  <input
                    id="profile-daily-goal"
                    type="number"
                    min={1}
                    max={10}
                    value={dailyGoalInput}
                    onChange={(e) => setDailyGoalInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-sm text-zinc-900 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:focus:border-[#C02042]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-bio" className="block text-xs font-medium text-zinc-700 dark:text-[#C8D5D6]">
                  Your Learning Goal
                </label>
                <input
                  id="profile-bio"
                  type="text"
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:focus:border-[#C02042]"
                />
              </div>

              {profileError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {profileError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:text-[#C8D5D6] dark:hover:bg-[#182528] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] cursor-pointer disabled:opacity-50"
                >
                  {saving && <InlineSpinner />}
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </section>

      {/* Rank Progression & XP Progress Bar */}
      <RankProgressionSection learner={learner} onNavigateTab={onNavigateTab} />

      {/* 4-Column KPI Summary Strip */}
      <section aria-label="Progress Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AnimatedRevealCard index={0}>
          <SpotlightCard accent="amber" className="h-full rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-[#90A7A8]">
              <span>Daily Streak</span>
              <Flame className={`h-4 w-4 ${learner.dailyStreak > 0 ? 'text-[#D11936] dark:text-[#E84366]' : 'text-zinc-400'}`} />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              <AnimatedCounter value={learner.dailyStreak} /> {learner.dailyStreak === 1 ? 'day' : 'days'}
            </p>
            <p className="mt-1.5 text-xs text-zinc-600 tabular-nums dark:text-[#90A7A8]">
              Today: {learner.todayCompletedCount} / {learner.dailyGoalQuests} daily goal ({dailyGoalPct}%)
            </p>
          </SpotlightCard>
        </AnimatedRevealCard>

        <AnimatedRevealCard index={1}>
          <SpotlightCard accent="cobalt" className="h-full rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-[#90A7A8]">
              <span>Level &amp; XP Points</span>
              <User className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              Level <AnimatedCounter value={learner.level} />
            </p>
            <div className="mt-2">
              <AnimatedProgressBar
                pct={Math.max(4, xpProgressPct)}
                barClassName="bg-[#D11936] dark:bg-[#C02042]"
              />
            </div>
            <p className="mt-1.5 text-xs text-zinc-600 tabular-nums dark:text-[#90A7A8]">
              {learner.xp} XP total ({learner.xpToNextLevel} XP to Level {learner.level + 1})
            </p>
          </SpotlightCard>
        </AnimatedRevealCard>

        <AnimatedRevealCard index={2}>
          <SpotlightCard accent="emerald" className="h-full rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-[#90A7A8]">
              <span>Lessons Finished</span>
              <CheckCircle2 className="h-4 w-4 text-[#059669] dark:text-emerald-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              <AnimatedCounter value={totalLessonsCleared} /> / {lessonQuestions.length}
            </p>
            <p className="mt-1.5 text-xs text-zinc-600 tabular-nums dark:text-[#90A7A8]">
              {Math.round((totalLessonsCleared / Math.max(1, lessonQuestions.length)) * 100)}% across 4 languages
            </p>
          </SpotlightCard>
        </AnimatedRevealCard>

        <AnimatedRevealCard index={3}>
          <SpotlightCard accent="amber" className="h-full rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-[#90A7A8]">
              <span>3D Trophies Won</span>
              <Shield className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              <AnimatedCounter value={learner.unlockedRelics.length} /> / 3
            </p>
            <p className="mt-1.5 text-xs text-zinc-600 tabular-nums dark:text-[#90A7A8]">
              {learner.bossPassesCount} Final {learner.bossPassesCount === 1 ? 'Test' : 'Tests'} passed
            </p>
          </SpotlightCard>
        </AnimatedRevealCard>
      </section>

      {/* Featured Relic Selector & Profile Showcase */}
      <FeaturedRelicSection
        learner={learner}
        onLearnerUpdated={onLearnerUpdated}
        onNavigateTab={onNavigateTab}
      />

      {/* Language Mastery Bar Chart (Recharts) */}
      <LanguageMasteryChart
        languageStats={languageStats}
        onPracticeTracks={() => onNavigateTab('missions')}
        onPracticeLanguage={onPracticeLanguage}
      />

      {/* 4-Language Circular Mastery Indicators */}
      <LanguageMasteryRings
        languageStats={languageStats}
        topicMastery={learner.topicMastery}
        languageStreaks={learner.languageStreaks}
        onPracticeTracks={() => onNavigateTab('missions')}
        onPracticeLanguage={onPracticeLanguage}
      />

      {/* Personalized Skill-Level Recommendations (Evaluated on Login) */}
      {learner.personalizedQueue && learner.personalizedQueue.length > 0 && (
        <section
          aria-labelledby="personalized-queue-heading"
          data-testid="personalized-queue"
          className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <SlidersHorizontal className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
              <div className="min-w-0">
                <h2 id="personalized-queue-heading" className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Recommended Practice Questions
                </h2>
                <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                  Picked for your current{' '}
                  <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                    {learner.skillProfile?.skillLabel || 'Beginner'}
                  </span>{' '}
                  level
                  {learner.skillProfile && learner.skillProfile.totalAttempts > 0
                    ? ` · ${learner.skillProfile.overallAccuracyPct}% recent accuracy`
                    : ' · Ready to start'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('adaptive')}
              className="text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
            >
              Open Smart Practice
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {learner.personalizedQueue.slice(0, 6).map((item, idx) => (
              <AnimatedRevealCard key={item.question.id} index={idx}>
                <div className="flex h-full flex-col justify-between rounded-lg border border-zinc-200 bg-zinc-50 p-4 transition-colors hover:border-zinc-300 dark:border-[#3F5859]/60 dark:bg-[#10181A] dark:hover:border-[#90A7A8]/70">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="font-semibold text-[#D11936] dark:text-[#E84366]">
                        {SHORT_LABEL_MAP[item.question.language]} · {formatDifficultyLabel(item.question.difficulty)}
                      </span>
                      <span className="text-zinc-500 dark:text-[#90A7A8]">{item.question.topic}</span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {item.question.title}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-[#90A7A8]">{item.matchReason}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-200/70 pt-3 dark:border-[#3F5859]">
                    <span className="text-[11px] font-medium text-zinc-500 truncate pr-2 dark:text-[#90A7A8]">
                      {item.question.topic}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.question.pool === 'lesson' && onPracticeLanguage) {
                          onPracticeLanguage(item.question.language, item.question.id);
                        } else {
                          onNavigateTab('adaptive');
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#D11936] hover:text-[#B91530] dark:text-[#E84366] dark:hover:text-rose-300 cursor-pointer"
                    >
                      Practice Now
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </AnimatedRevealCard>
            ))}
          </div>
        </section>
      )}

      {/* Daily Milestone Tracker & Bonus XP Award */}
      <ScrollRevealSection>
      <SpotlightCard
        accent={learner.dailyMilestoneAwarded ? 'emerald' : 'cobalt'}
        className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        <section aria-labelledby="daily-milestone-heading" className="relative">
          {learner.dailyMilestoneAwarded && (
            <CelebrationBurst burstKey={learner.dailyMilestoneClaimedDate || 'milestone'} />
          )}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Target
                  className={`h-4 w-4 ${learner.dailyMilestoneAwarded ? 'text-[#059669] dark:text-emerald-400' : 'text-[#D11936] dark:text-[#E84366]'}`}
                  aria-hidden="true"
                />
                <h2 id="daily-milestone-heading" className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Daily Goal Bonus
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                Finish {milestoneTarget} {milestoneTarget === 1 ? 'lesson' : 'lessons'} or Final Tests today to earn{' '}
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">+{learner.dailyMilestoneBonusXp} Bonus XP</span>.
              </p>
            </div>

            {learner.dailyMilestoneAwarded ? (
              <div className="inline-flex items-center gap-1.5 self-start rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-800 shrink-0 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Award className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Daily Goal Met · +{learner.dailyMilestoneBonusXp} Bonus XP
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 self-start rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 tabular-nums shrink-0 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6]">
                <span>{milestoneRemaining} left today</span>
                <span className="text-zinc-300 dark:text-[#3F5859]" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-[#D11936] dark:text-[#E84366]">+{learner.dailyMilestoneBonusXp} Bonus XP</span>
              </div>
            )}
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-700 dark:text-[#C8D5D6]">Today&apos;s Goal Progress</span>
              <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                {milestoneCompleted} / {milestoneTarget} completed ({milestonePct}%)
              </span>
            </div>
            <div className="mt-2">
              <AnimatedProgressBar
                pct={Math.max(milestoneCompleted > 0 ? 4 : 0, milestonePct)}
                heightClassName="h-2.5"
                barClassName={learner.dailyMilestoneMet ? 'bg-[#059669] dark:bg-emerald-500' : 'bg-[#D11936] dark:bg-[#C02042]'}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-100 pt-4 dark:border-[#3F5859]/60">
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Milestone checkpoints">
              {Array.from({ length: milestoneTarget }, (_, idx) => {
                const stepNum = idx + 1;
                const done = stepNum <= milestoneCompleted;
                return (
                  <div
                    key={stepNum}
                    className={`inline-flex h-7 min-w-[2.25rem] items-center justify-center gap-1 rounded-md border px-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                      done
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#90A7A8]'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3 w-3 text-[#059669] dark:text-emerald-400" aria-hidden="true" />}
                    {stepNum}
                  </div>
                );
              })}
              <div
                className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 font-mono text-xs font-semibold tabular-nums ${
                  learner.dailyMilestoneAwarded
                    ? 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200'
                    : 'border-zinc-200 bg-white text-zinc-600 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6]'
                }`}
              >
                <Award className="h-3 w-3" aria-hidden="true" />+{learner.dailyMilestoneBonusXp} XP
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                {learner.dailyMilestoneAwarded && learner.dailyMilestoneClaimedDate
                  ? `Bonus earned on ${learner.dailyMilestoneClaimedDate}`
                  : 'Change this target anytime with Edit Profile'}
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('missions')}
                className="tactile-press inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] cursor-pointer"
              >
                {learner.dailyMilestoneAwarded ? 'Keep Practicing' : 'Do Next Lesson'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      </SpotlightCard>
      </ScrollRevealSection>

      {/* Language-Specific Skill Badges */}
      <SkillBadgesSection
        clearedQuestionIds={learner.clearedQuestionIds}
        onPracticeLanguage={
          onPracticeLanguage
            ? (lang) => onPracticeLanguage(lang)
            : () => onNavigateTab('missions')
        }
      />

      {/* Achievements Section (Topic Mastery & Recent Activity) */}
      <ScrollRevealSection delay={0.04}>
      <section
        aria-labelledby="achievements-heading"
        data-testid="dashboard-achievements"
        className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
          <div className="flex items-start sm:items-center gap-2.5">
            <Trophy className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
            <div>
              <h2 id="achievements-heading" className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Badges &amp; Achievements
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                Unlocked automatically as you finish lessons and keep up your study streak.
              </p>
            </div>
          </div>
          <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-800 tabular-nums dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200">
            {achievements.earnedCount} / {achievements.totalCount} Earned
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.badges.map((badge, idx) => {
            const pct = Math.min(
              100,
              Math.round((badge.progressCurrent / Math.max(1, badge.progressTarget)) * 100),
            );
            return (
              <AnimatedRevealCard key={badge.id} index={idx}>
                <SpotlightCard
                  accent={badge.earned ? 'emerald' : 'cobalt'}
                  className={`h-full rounded-xl border p-4 transition-colors ${
                    badge.earned
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/70 dark:bg-emerald-950/25'
                      : 'border-zinc-200 bg-zinc-50 dark:border-[#3F5859]/60 dark:bg-[#10181A]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                          badge.earned
                            ? 'border-emerald-300 bg-emerald-100 text-[#059669] dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                            : 'border-zinc-200 bg-white text-zinc-400 dark:border-[#3F5859] dark:bg-[#05090A] dark:text-[#90A7A8]'
                        }`}
                      >
                        {badge.earned ? (
                          <Trophy className="h-4 w-4" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-medium uppercase tracking-wide text-zinc-500 dark:text-[#90A7A8]">
                          {badge.category}
                        </p>
                        <h3 className="mt-0.5 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {badge.title}
                        </h3>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[11px] font-semibold ${
                        badge.earned ? 'text-[#059669] dark:text-emerald-400' : 'text-zinc-500 dark:text-[#90A7A8]'
                      }`}
                    >
                      {badge.earned ? 'EARNED' : 'LOCKED'}
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                    {badge.description}
                  </p>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-zinc-600 dark:text-[#90A7A8]">
                      <span>Progress</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {badge.progressLabel}
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <AnimatedProgressBar
                        pct={Math.max(badge.progressCurrent > 0 ? 6 : 0, pct)}
                        trackClassName="bg-zinc-200 dark:bg-[#3F5859]/45"
                        barClassName={badge.earned ? 'bg-[#059669] dark:bg-emerald-500' : 'bg-[#D11936] dark:bg-[#C02042]'}
                      />
                    </div>
                  </div>
                </SpotlightCard>
              </AnimatedRevealCard>
            );
          })}
        </div>
      </section>
      </ScrollRevealSection>

      {/* Balanced Row 1: Lessons by Subject + Trophies & Recent Practice */}
      <ScrollRevealSection delay={0.04}>
      <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Lessons by Subject */}
        <section className="flex min-w-0 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Lessons by Subject
              </h2>
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#10181A]">
                {LANGUAGE_TRACKS.map((track) => {
                  const active = missionLangFilter === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => setMissionLangFilter(track.id)}
                      className={`relative rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'text-[#D11936] dark:text-[#E84366]'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-[#C8D5D6] dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="dashboard-lang-filter"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#05090A]"
                        />
                      )}
                      <span className="relative z-10">{track.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 divide-y divide-zinc-100 dark:divide-[#3F5859]/45">
              {missionProgress.map(([num, m]) => (
                <div key={num} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    Unit {num}: {m.title}
                  </span>
                  <span
                    className={`shrink-0 font-mono tabular-nums ${
                      m.cleared === m.total
                        ? 'font-semibold text-[#059669] dark:text-emerald-400'
                        : 'text-zinc-500 dark:text-[#90A7A8]'
                    }`}
                  >
                    {m.cleared} / {m.total} done
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3.5 dark:border-[#3F5859]/60">
            <span className="font-mono text-xs text-zinc-600 tabular-nums dark:text-[#90A7A8]">
              {SHORT_LABEL_MAP[missionLangFilter]} total: {activeSubjectTotals.cleared}/{activeSubjectTotals.total} ({activeSubjectTotals.pct}%)
            </span>
            <button
              type="button"
              onClick={() =>
                onPracticeLanguage
                  ? onPracticeLanguage(missionLangFilter)
                  : onNavigateTab('missions')
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
            >
              Open {SHORT_LABEL_MAP[missionLangFilter]} Lessons
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Right: Collected Trophies & Recent Practice */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-6">
          <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                3D Trophies Won
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('relics')}
                className="text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
              >
                Open Trophy Room
              </button>
            </div>

            {unlockedRelicDefs.length === 0 ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-zinc-600 dark:text-[#90A7A8]">
                  No 3D trophies won yet. Pass a 3-question Final Test to win Storm Core!
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('boss')}
                  className="rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Take a Final Test
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {unlockedRelicDefs.map((relic) => (
                  <div key={relic.slug} className="flex items-center gap-3">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#09090B] dark:bg-[#020103]">
                      <RelicImage
                        src={relic.imageUrl}
                        alt={`${relic.name} trophy`}
                        name={relic.name}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{relic.name}</p>
                      <p className="truncate text-xs text-zinc-600 dark:text-[#90A7A8]">{relic.skillName}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-1 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div>
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
                <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Recent Practice History
                </h2>
                {learner.recentActivity.length > 0 && (
                  <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                    Last {Math.min(6, learner.recentActivity.length)} runs
                  </span>
                )}
              </div>

              {learner.recentActivity.length === 0 ? (
                <div className="mt-4 space-y-4">
                  <p className="text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                    No lessons submitted yet. Finish your first coding lesson or test a script in Python Lab to start building your practice log and daily streak.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('missions')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Start First Lesson
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('python-lab')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Open Python Lab
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 divide-y divide-zinc-100 dark:divide-[#3F5859]/45">
                  {learner.recentActivity.slice(0, 6).map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">{item.label}</p>
                        <p className="text-zinc-500 dark:text-[#90A7A8]">
                          {item.kind === 'mission'
                            ? 'Lesson'
                            : item.kind === 'boss'
                              ? 'Final Test'
                              : item.kind === 'milestone'
                                ? 'Daily Bonus'
                                : 'Smart Practice'}{' '}
                          · {new Date(item.timestampMs).toLocaleTimeString()}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 font-mono font-semibold ${
                          item.passed ? 'text-[#059669] dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {item.passed ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            PASS
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" />
                            FAIL
                          </>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
      </ScrollRevealSection>

      {/* Row 2: Full-Width Multi-Column Skills & Topics Progress */}
      <ScrollRevealSection delay={0.05}>
        <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5 dark:border-[#3F5859]/60">
            <div>
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Skills &amp; Topics Progress
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                Live topic mastery level and recent accuracy across all subjects.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#10181A]">
                {([{ id: 'all', label: 'All' }, ...LANGUAGE_TRACKS.map((t) => ({ id: t.id, label: t.shortLabel }))] as const).map((tab) => {
                  const active = topicLangFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTopicLangFilter(tab.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#D11936] shadow-xs dark:bg-[#05090A] dark:text-[#E84366]'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-[#C8D5D6] dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('adaptive')}
                className="text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
              >
                Practice Weak Topic →
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTopics.map((item) => (
              <div
                key={item.topic}
                className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-[#3F5859]/60 dark:bg-[#10181A]"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-[#D11936] dark:text-[#E84366]">
                    {SHORT_LABEL_MAP[item.language] || item.language}
                  </span>
                  <span className="font-mono text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                    Level {item.level} · {item.accuracyPct}% ({item.correctInWindow}/{item.attemptsInWindow})
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {item.topic}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-[#3F5859]/45">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.accuracyPct >= 75
                        ? 'bg-[#059669] dark:bg-emerald-500'
                        : 'bg-[#D11936] dark:bg-[#C02042]'
                    }`}
                    style={{ width: `${Math.max(item.attemptsInWindow > 0 ? 6 : 0, item.accuracyPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </ScrollRevealSection>
    </div>
  );
}
