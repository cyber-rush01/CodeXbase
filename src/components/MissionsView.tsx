import { ArrowLeft, ArrowRight, Award, BookOpen, CheckCircle2, ChevronDown, ChevronRight, Clock, Code2, Flame, Lock, Play, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGE_TRACKS } from '../core/curriculumData';
import { MOTION_EASE_OUT, MOTION_TIMING, computeStaggerDelay } from '../core/motionMath';
import { LANGUAGE_SYNTAX_TIPS } from '../core/pythonLabHelpers';
import { formatDifficultyLabel, formatTrackSubject } from '../core/studentLabels';
import type { LanguageSlug, LearnerStateSnapshot, SanitizedQuestion } from '../core/types';
import { api } from './api';
import {
  AnimatedCounter,
  CelebrationBurst,
  CodeXShimmerSkeleton,
  InlineSpinner,
  SpotlightCard,
} from './MotionPrimitives';
import { PromptText } from './PromptText';

interface MissionsViewProps {
  learner: LearnerStateSnapshot;
  initialLanguage?: LanguageSlug;
  initialQuestionId?: string | null;
  onLearnerUpdated: (next: LearnerStateSnapshot) => void;
  onMissionReward?: (reward: {
    xpAwarded: number;
    dailyStreak: number;
    streakIncreased: boolean;
  }) => void;
  onGoToBoss: () => void;
  onGoToCtf?: () => void;
  onOpenPythonLab?: () => void;
}

const EDITOR_HINT_BY_LANGUAGE: Record<LanguageSlug, string> = {
  python: 'Extra spaces & quote styles are handled automatically',
  sql: 'UPPERCASE or lowercase SQL words both work',
  html_css: 'Extra spaces & semicolons are handled automatically',
  javascript: 'Quotes & semicolons are handled automatically',
};

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MissionsView({
  learner,
  initialLanguage,
  initialQuestionId,
  onLearnerUpdated,
  onMissionReward,
  onGoToBoss,
  onGoToCtf,
  onOpenPythonLab,
}: MissionsViewProps) {
  const reducedMotion = useReducedMotion();
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageSlug>(initialLanguage || 'python');
  const [selectedId, setSelectedId] = useState<string>(initialQuestionId || 'PY-LQ-01');
  const [codeByQuestion, setCodeByQuestion] = useState<Record<string, string>>({});
  const [inputMode, setInputMode] = useState<'editor' | 'chips'>('editor');
  const [submitting, setSubmitting] = useState(false);
  const [castingSkill, setCastingSkill] = useState(false);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    message: string;
    editorial?: string;
    xpAwarded?: number;
    milestoneBonusAwarded?: number;
    dailyChallengeBonusAwarded?: number;
    dailyStreak?: number;
    streakIncreased?: boolean;
  } | null>(null);
  const [skillHint, setSkillHint] = useState<{
    skillName: string;
    revealedHint: string;
  } | null>(null);
  const [skillError, setSkillError] = useState<string | null>(null);
  const [burstCounter, setBurstCounter] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const rolloverRefreshRef = useRef<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getMissions('all')
      .then((res) => {
        if (!active) return;
        setQuestions(res.questions);
        const initialDrafts: Record<string, string> = {};
        for (const q of res.questions) {
          initialDrafts[q.id] = q.starterCode;
        }
        setCodeByQuestion((prev) => ({ ...initialDrafts, ...prev }));
        const targetLang = initialLanguage || 'python';
        const explicitQ = initialQuestionId
          ? res.questions.find((q) => q.id === initialQuestionId)
          : undefined;
        const firstForLang =
          explicitQ || res.questions.find((q) => q.language === targetLang) || res.questions[0];
        if (firstForLang) {
          setSelectedLanguage(firstForLang.language);
          setSelectedId(firstForLang.id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialLanguage, initialQuestionId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const dailyChallenge = learner.dailyChallenge;

  useEffect(() => {
    if (!dailyChallenge) return;
    if (nowMs >= dailyChallenge.resetsAtMs && rolloverRefreshRef.current !== dailyChallenge.dateKey) {
      rolloverRefreshRef.current = dailyChallenge.dateKey;
      api.getState().then(onLearnerUpdated).catch(() => {});
    }
  }, [nowMs, dailyChallenge, onLearnerUpdated]);

  const clearedSet = useMemo(() => new Set(learner.clearedQuestionIds), [learner.clearedQuestionIds]);

  const activeTrack = useMemo(
    () => LANGUAGE_TRACKS.find((t) => t.id === selectedLanguage) || LANGUAGE_TRACKS[0],
    [selectedLanguage],
  );

  const languageQuestions = useMemo(
    () => questions.filter((q) => q.language === selectedLanguage),
    [questions, selectedLanguage],
  );

  const missionsGrouped = useMemo(() => {
    const groups = new Map<number, { title: string; items: SanitizedQuestion[] }>();
    for (const q of languageQuestions) {
      const num = q.missionNumber || 1;
      if (!groups.has(num)) {
        groups.set(num, { title: q.missionTitle || `Mission ${num}`, items: [] });
      }
      groups.get(num)!.items.push(q);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [languageQuestions]);

  const activeQuestion = useMemo(
    () => languageQuestions.find((q) => q.id === selectedId) || languageQuestions[0] || null,
    [languageQuestions, selectedId],
  );

  const activeQuestionIndex = useMemo(
    () => (activeQuestion ? languageQuestions.findIndex((q) => q.id === activeQuestion.id) : -1),
    [languageQuestions, activeQuestion],
  );
  const prevQuestion = activeQuestionIndex > 0 ? languageQuestions[activeQuestionIndex - 1] : null;
  const nextQuestion =
    activeQuestionIndex >= 0 && activeQuestionIndex < languageQuestions.length - 1
      ? languageQuestions[activeQuestionIndex + 1]
      : null;

  useEffect(() => {
    if (!activeQuestion) return;
    const key = `${selectedLanguage}:${activeQuestion.missionNumber || 1}`;
    setExpandedUnits((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, [activeQuestion, selectedLanguage]);

  const toggleUnitExpanded = (unitNum: number) => {
    const key = `${selectedLanguage}:${unitNum}`;
    setExpandedUnits((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? false),
    }));
  };

  const allUnitsExpanded = useMemo(
    () =>
      missionsGrouped.length > 0 &&
      missionsGrouped.every(([unitNum]) => expandedUnits[`${selectedLanguage}:${unitNum}`]),
    [missionsGrouped, expandedUnits, selectedLanguage],
  );

  const handleToggleAllUnits = () => {
    const nextState: Record<string, boolean> = { ...expandedUnits };
    const expandAll = !allUnitsExpanded;
    for (const [unitNum] of missionsGrouped) {
      const key = `${selectedLanguage}:${unitNum}`;
      nextState[key] =
        expandAll || unitNum === (activeQuestion?.missionNumber || 1);
    }
    setExpandedUnits(nextState);
  };

  const languageCountsMap = useMemo(() => {
    const map = new Map<LanguageSlug, { cleared: number; total: number }>();
    for (const track of LANGUAGE_TRACKS) {
      const items = questions.filter((q) => q.language === track.id);
      const cleared = items.filter((q) => clearedSet.has(q.id)).length;
      map.set(track.id, { cleared, total: items.length });
    }
    return map;
  }, [questions, clearedSet]);

  const activeLangProgress = languageCountsMap.get(selectedLanguage) || { cleared: 0, total: 0 };
  const totalLessonCleared = useMemo(
    () => questions.filter((q) => clearedSet.has(q.id)).length,
    [questions, clearedSet],
  );

  const ownsStormCore = learner.unlockedRelics.some((r) => r.slug === 'storm-core');
  const activeRelic = learner.unlockedRelics[0]?.slug || 'storm-core';

  const handleSelectLanguage = (lang: LanguageSlug) => {
    setSelectedLanguage(lang);
    setFeedback(null);
    setSkillHint(null);
    setSkillError(null);
    const first = questions.find((q) => q.language === lang);
    if (first) {
      setSelectedId(first.id);
    }
  };

  const handleSelectQuestion = (q: SanitizedQuestion) => {
    setSelectedId(q.id);
    setFeedback(null);
    setSkillHint(null);
    setSkillError(null);
  };

  const handleSubmit = async () => {
    if (!activeQuestion) return;
    const code = codeByQuestion[activeQuestion.id] ?? activeQuestion.starterCode;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.submitMissionOrPractice(activeQuestion.id, code);
      onLearnerUpdated(res.snapshot);
      setFeedback({
        passed: res.passed,
        message: res.message,
        editorial: res.editorial,
        xpAwarded: res.xpAwarded,
        milestoneBonusAwarded: res.milestoneBonusAwarded,
        dailyChallengeBonusAwarded: res.dailyChallengeBonusAwarded,
        dailyStreak: res.dailyStreak,
        streakIncreased: res.streakIncreased,
      });
      if (res.passed) {
        setBurstCounter((c) => c + 1);
        onMissionReward?.({
          xpAwarded: res.xpAwarded,
          dailyStreak: res.dailyStreak,
          streakIncreased: res.streakIncreased,
        });
      }
    } catch (err) {
      setFeedback({
        passed: false,
        message: err instanceof Error ? err.message : 'Submission error.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCastSkill = async () => {
    if (!activeQuestion) return;
    setCastingSkill(true);
    setSkillError(null);
    try {
      const missionKey = `${activeQuestion.language}_mission_${activeQuestion.missionNumber || 1}`;
      const res = await api.castSkill(
        activeRelic,
        'practice_lesson',
        missionKey,
        activeQuestion.id,
      );
      onLearnerUpdated(res.snapshot);
      if (res.allowed && res.revealedHint) {
        setSkillHint({
          skillName: res.skillName || 'Relic Skill',
          revealedHint: res.revealedHint,
        });
      } else {
        setSkillError(
          res.reason === 'RELIC_NOT_OWNED'
            ? 'Hint button locked. Pass 1 Final Test to unlock Storm Core!'
            : res.reason === 'MAX_USES_EXHAUSTED'
              ? 'You already used your 1 hint for this lesson group.'
              : `Hint unavailable: ${res.reason}`,
        );
      }
    } catch (err) {
      setSkillError(err instanceof Error ? err.message : 'Could not activate skill.');
    } finally {
      setCastingSkill(false);
    }
  };

  const handleResetProgress = async () => {
    const next = await api.resetState();
    onLearnerUpdated(next);
    setFeedback(null);
    setSkillHint(null);
    setSkillError(null);
  };

  const appendChip = (chip: string) => {
    if (!activeQuestion) return;
    const current = codeByQuestion[activeQuestion.id] ?? '';
    const trimmed = current.trimEnd();
    if (activeQuestion.language === 'python') {
      const next =
        current.trim().length === 0 || current.endsWith('    ')
          ? `${trimmed}\n    ${chip}`
          : `${current}\n${chip}`;
      setCodeByQuestion((prev) => ({
        ...prev,
        [activeQuestion.id]:
          current === activeQuestion.starterCode && chip.startsWith('def ')
            ? chip
            : next.trimStart(),
      }));
      return;
    }

    const next = trimmed.length === 0 ? chip : `${trimmed}\n${chip}`;
    setCodeByQuestion((prev) => ({
      ...prev,
      [activeQuestion.id]: next,
    }));
  };

  let missionItemFlatIdx = 0;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 sm:py-9 space-y-6">
      {/* Clean Single-Row Workspace Header */}
      <section className="flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#3F5859]/60">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
            {activeTrack.label} · {formatTrackSubject(selectedLanguage)}
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-zinc-100">
            Coding Lessons
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-[#90A7A8]">
            Pick a lesson on the left, write or tap your code on the right, and click Submit Answer.{' '}
            {onGoToCtf && (
              <button
                type="button"
                onClick={onGoToCtf}
                className="font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
              >
                Try Coding Challenges ({learner.ctfFlagsCaptured ?? 0}/{learner.ctfTotalFlags ?? 10}) →
              </button>
            )}
            {selectedLanguage === 'python' && onOpenPythonLab && (
              <>
                {' · '}
                <button
                  type="button"
                  onClick={onOpenPythonLab}
                  className="font-semibold text-zinc-900 hover:text-[#D11936] hover:underline dark:text-zinc-100 dark:hover:text-[#E84366] cursor-pointer"
                >
                  Open Python Practice Lab →
                </button>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 shrink-0 text-sm">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
              {activeTrack.shortLabel} Progress
            </p>
            <p className="font-mono text-base font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
              {activeLangProgress.cleared} / {activeLangProgress.total || 0}
              <span className="ml-2 text-xs font-normal text-zinc-500 dark:text-[#90A7A8]">
                ({totalLessonCleared}/{questions.length || 40} total)
              </span>
            </p>
          </div>
          <div className="h-7 w-px bg-zinc-200 dark:bg-[#3F5859]/45" aria-hidden="true" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">XP</p>
            <p className="font-mono text-base font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
              <AnimatedCounter value={learner.xp} />
            </p>
          </div>
          <div className="h-7 w-px bg-zinc-200 dark:bg-[#3F5859]/45" aria-hidden="true" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">Streak</p>
            <p className="inline-flex items-center gap-1 font-mono text-base font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
              <Flame className={`h-4 w-4 ${learner.dailyStreak > 0 ? 'text-[#FB374F]' : 'text-zinc-400'}`} />
              {learner.dailyStreak}d
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetProgress}
            title="Reset your learning progress"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </section>

      {/* Compact Track Switcher + Slim Daily Challenge Strip */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Programming Language Tracks"
          className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {LANGUAGE_TRACKS.map((track, idx) => {
            const active = selectedLanguage === track.id;
            const counts = languageCountsMap.get(track.id) || { cleared: 0, total: 0 };
            return (
              <motion.button
                key={track.id}
                type="button"
                role="tab"
                aria-selected={active}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: MOTION_TIMING.frequentSec,
                  delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.04, 4),
                  ease: MOTION_EASE_OUT,
                }}
                onClick={() => handleSelectLanguage(track.id)}
                className={`relative flex items-center justify-between overflow-hidden rounded-xl border px-4 py-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#D11936] bg-rose-50/60 text-zinc-950 dark:border-[#C02042] dark:bg-[#340F15] dark:text-zinc-100'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-[#3F5859]/60 dark:bg-[#080D0F] dark:text-[#C8D5D6] dark:hover:border-[#90A7A8]/70 dark:hover:bg-[#182528]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="missions-lang-tab-bar"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-y-0 left-0 w-1 bg-[#D11936] dark:bg-[#C02042]"
                  />
                )}
                <span className={`pl-1 font-display text-sm font-bold ${active ? 'text-[#D11936] dark:text-[#E84366]' : 'text-zinc-950 dark:text-zinc-100'}`}>
                  {track.label}
                </span>
                <span
                  className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                    active
                      ? 'border-[#D11936]/30 bg-white text-[#D11936] dark:border-[#90132F] dark:bg-[#080D0F] dark:text-[#E84366]'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#90A7A8]'
                  }`}
                >
                  {counts.cleared}/{counts.total}
                </span>
              </motion.button>
            );
          })}
        </div>

        {dailyChallenge && (
          <SpotlightCard
            accent={dailyChallenge.completed ? 'emerald' : 'cobalt'}
            className="rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
          >
            <section
              aria-labelledby="daily-challenge-heading"
              data-testid="daily-coding-challenge-card"
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#D11936] dark:text-[#E84366]">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  Daily Challenge
                </span>
                <span className="text-zinc-300 dark:text-[#3F5859]" aria-hidden="true">·</span>
                <h2
                  id="daily-challenge-heading"
                  className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100"
                >
                  {dailyChallenge.languageLabel}: {dailyChallenge.title}
                </h2>
                <span className="font-mono text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                  <Clock className="mr-1 inline h-3 w-3 text-zinc-400" aria-hidden="true" />
                  {formatCountdown(dailyChallenge.resetsAtMs - nowMs)}
                </span>
                {dailyChallenge.completed ? (
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#059669] dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Claimed (+{dailyChallenge.bonusXp} XP)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#D11936] dark:text-[#E84366]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    +{dailyChallenge.bonusXp} Bonus XP
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedLanguage(dailyChallenge.language);
                  setSelectedId(dailyChallenge.questionId);
                  setFeedback(null);
                  setSkillHint(null);
                  setSkillError(null);
                  window.setTimeout(() => {
                    editorRef.current?.focus();
                  }, 50);
                }}
                className="tactile-press btn-sheen group/daily inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#E11D48] cursor-pointer whitespace-nowrap"
              >
                {activeQuestion?.id === dailyChallenge.questionId
                  ? 'Active in Editor'
                  : dailyChallenge.completed
                    ? 'Review Challenge'
                    : 'Jump to Challenge'}
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/daily:translate-x-0.5" aria-hidden="true" />
              </button>
            </section>
          </SpotlightCard>
        )}
      </div>

      {loading ? (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <CodeXShimmerSkeleton variant="workspace" />
          </div>
          <div className="lg:col-span-8">
            <CodeXShimmerSkeleton variant="workspace" />
          </div>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Zone: Compact Collapsible Curriculum Navigator */}
          <aside
            aria-label="Mission List"
            className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  Lesson List
                </h2>
                <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                  {activeLangProgress.cleared}/{activeLangProgress.total}
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleAllUnits}
                className="text-[11px] font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
              >
                {allUnitsExpanded ? 'Collapse Units' : 'Expand All'}
              </button>
            </div>

            <div className="divide-y divide-zinc-100 dark:divide-[#3F5859]/45">
              {missionsGrouped.map(([missionNum, group], groupIdx) => {
                const unitKey = `${selectedLanguage}:${missionNum}`;
                const isExpanded = Boolean(expandedUnits[unitKey]);
                const unitClearedCount = group.items.filter((q) => clearedSet.has(q.id)).length;
                const containsActive = group.items.some((q) => q.id === activeQuestion?.id);
                return (
                  <motion.div
                    key={`${selectedLanguage}-group-${missionNum}`}
                    initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: MOTION_TIMING.milestoneSec,
                      delay: reducedMotion ? 0 : computeStaggerDelay(groupIdx, 0.04, 6),
                      ease: MOTION_EASE_OUT,
                    }}
                    className="py-2.5 first:pt-1 last:pb-1"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleUnitExpanded(missionNum)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-[#182528] cursor-pointer"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-[#C8D5D6]">
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                        )}
                        <span className={`truncate ${containsActive ? 'text-[#D11936] dark:text-[#E84366]' : ''}`}>
                          Unit {missionNum}: {group.title}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-mono text-[11px] tabular-nums ${
                          unitClearedCount === group.items.length
                            ? 'font-semibold text-[#059669] dark:text-emerald-400'
                            : 'text-zinc-500 dark:text-[#90A7A8]'
                        }`}
                      >
                        {unitClearedCount}/{group.items.length}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-1.5 space-y-1 pl-2">
                        {group.items.map((q) => {
                          const isSelected = activeQuestion?.id === q.id;
                          const isCleared = clearedSet.has(q.id);
                          const staggerIdx = missionItemFlatIdx++;
                          return (
                            <motion.button
                              key={`${selectedLanguage}-${q.id}`}
                              type="button"
                              initial={reducedMotion ? false : { opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{
                                duration: MOTION_TIMING.milestoneSec,
                                delay: reducedMotion ? 0 : computeStaggerDelay(staggerIdx, 0.03, 6),
                                ease: MOTION_EASE_OUT,
                              }}
                              onClick={() => handleSelectQuestion(q)}
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#D11936]/10 font-medium text-[#D11936] dark:bg-[#340F15] dark:text-[#E84366]'
                                  : 'text-zinc-700 hover:bg-zinc-50 dark:text-[#C8D5D6] dark:hover:bg-[#182528]'
                              }`}
                            >
                              <span className="truncate pr-2">{q.title}</span>
                              <span className="shrink-0 font-mono text-xs tabular-nums">
                                {isCleared ? (
                                  <span className="inline-flex items-center gap-1 text-[#059669] dark:text-emerald-400">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Done
                                  </span>
                                ) : (
                                  <span className="text-zinc-400 dark:text-[#90A7A8]">
                                    {formatDifficultyLabel(q.difficulty)}
                                  </span>
                                )}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </aside>

          {/* Right Zone: Interactive Coding Stage */}
          <main className="min-w-0 rounded-xl border border-zinc-200 bg-white p-6 sm:p-7 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-8">
            {activeQuestion ? (
              <motion.div
                key={activeQuestion.id}
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4 dark:border-[#3F5859]/60">
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                      {activeTrack.label} · {activeQuestion.topic} · {formatDifficultyLabel(activeQuestion.difficulty)}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
                      {activeQuestion.title}
                    </h2>
                  </div>

                  {/* Segmented Input Mode Control */}
                  <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#020103]">
                    <button
                      type="button"
                      onClick={() => setInputMode('editor')}
                      className={`relative rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        inputMode === 'editor'
                          ? 'text-zinc-950 dark:text-zinc-100'
                          : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-white'
                      }`}
                    >
                      {inputMode === 'editor' && (
                        <motion.span
                          layoutId="missions-input-mode"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                        />
                      )}
                      <span className="relative z-10">Code Editor</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode('chips')}
                      className={`relative rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        inputMode === 'chips'
                          ? 'text-zinc-950 dark:text-zinc-100'
                          : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-white'
                      }`}
                    >
                      {inputMode === 'chips' && (
                        <motion.span
                          layoutId="missions-input-mode"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                        />
                      )}
                      <span className="relative z-10">Tap-to-Fill</span>
                    </button>
                  </div>
                </div>

                <PromptText
                  text={activeQuestion.prompt}
                  className="mt-4 text-sm leading-relaxed text-zinc-700 dark:text-[#C8D5D6]"
                />

                <div className="mt-4 overflow-x-auto rounded-lg bg-zinc-50 px-4 py-3 font-mono text-xs text-zinc-700 dark:bg-[#10181A] dark:text-[#C8D5D6]">
                  Sample: {activeQuestion.sampleCase}
                </div>

                {/* Hint Helper Bar */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-zinc-100 py-3 dark:border-[#3F5859]/60">
                  <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-[#90A7A8]">
                    {ownsStormCore ? (
                      <Sparkles className="h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]" />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0 text-zinc-400 dark:text-[#90A7A8]" />
                    )}
                    <span>
                      {ownsStormCore
                        ? 'Trophy Hint Ready (1 free first-line hint per unit)'
                        : 'Pass 1 Final Test to unlock the Step-by-Step Hint button'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCastSkill}
                      disabled={castingSkill}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" />
                      {castingSkill ? 'Checking...' : 'Show Hint'}
                    </button>
                    {!ownsStormCore && (
                      <button
                        type="button"
                        onClick={onGoToBoss}
                        className="text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
                      >
                        Go to Final Tests
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {skillHint && (
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4 rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 dark:border-[#90132F] dark:bg-[#340F15]"
                    >
                      <p className="text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                        {skillHint.skillName} Activated
                      </p>
                      <pre className="mt-1.5 overflow-x-auto font-mono text-xs text-zinc-800 dark:text-zinc-200">
                        {skillHint.revealedHint}
                      </pre>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence initial={false}>
                  {skillError && (
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300"
                    >
                      {skillError}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Tap-to-Fill Quick Chips */}
                <AnimatePresence initial={false}>
                  {inputMode === 'chips' && (
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                      className="mt-4"
                    >
                      <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-[#90A7A8]">
                        Tap code blocks to insert into your solution:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(activeQuestion.tapChips && activeQuestion.tapChips.length > 0
                          ? activeQuestion.tapChips
                          : [activeQuestion.starterCode.trim()]
                        ).map((chip, idx) => (
                          <motion.button
                            key={idx}
                            type="button"
                            whileHover={reducedMotion ? undefined : { y: -2 }}
                            whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                            onClick={() => appendChip(chip)}
                            className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs text-zinc-800 hover:border-[#D11936] hover:bg-white dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:border-[#C02042] dark:hover:bg-[#182528] cursor-pointer"
                          >
                            {chip}
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Code Editor Surface */}
                <div className="mt-4">
                  <label
                    htmlFor="mission-code-editor"
                    className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-zinc-500 dark:text-[#90A7A8]"
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Code2 className="h-3.5 w-3.5" />
                      {activeTrack.label} Submission
                    </span>
                    <span>{EDITOR_HINT_BY_LANGUAGE[activeQuestion.language]}</span>
                  </label>
                  <textarea
                    ref={editorRef}
                    id="mission-code-editor"
                    rows={8}
                    spellCheck={false}
                    value={codeByQuestion[activeQuestion.id] ?? activeQuestion.starterCode}
                    onChange={(e) =>
                      setCodeByQuestion((prev) => ({
                        ...prev,
                        [activeQuestion.id]: e.target.value,
                      }))
                    }
                    className="code-editor w-full rounded-lg border border-zinc-700 bg-[#09090B] p-4 font-mono text-sm leading-relaxed text-zinc-100 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#020103] dark:focus:border-[#C02042]"
                  />
                </div>

                {/* Action Row */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCodeByQuestion((prev) => ({
                        ...prev,
                        [activeQuestion.id]: activeQuestion.starterCode,
                      }))
                    }
                    className="rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:bg-[#182528] cursor-pointer"
                  >
                    Reset Starter Code
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="tactile-press btn-sheen w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D48] cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? <InlineSpinner className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {submitting ? 'Grading...' : 'Submit Answer'}
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {feedback && (
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      role="status"
                      className={`relative mt-4 overflow-hidden rounded-lg border p-4 ${
                        feedback.passed
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-red-300 bg-red-50 text-red-950 dark:border-red-800/70 dark:bg-red-950/45 dark:text-red-200'
                      }`}
                    >
                      {feedback.passed && burstCounter > 0 && (
                        <CelebrationBurst burstKey={burstCounter} />
                      )}
                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-semibold">
                          {feedback.passed ? 'Passed · ' : 'Failed · '}
                          {feedback.message}
                        </p>

                        {feedback.passed && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-emerald-800 tabular-nums dark:border-emerald-800 dark:bg-[#080D0F] dark:text-emerald-300">
                              <Award className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              +{feedback.xpAwarded ?? 0} XP
                            </span>
                            {(feedback.dailyChallengeBonusAwarded ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-xs font-semibold text-[#D11936] tabular-nums dark:border-[#90132F] dark:bg-[#340F15] dark:text-[#E84366]">
                                <Zap className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" />
                                +{feedback.dailyChallengeBonusAwarded} Daily Challenge Bonus
                              </span>
                            )}
                            {(feedback.milestoneBonusAwarded ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-xs font-semibold text-[#D11936] tabular-nums dark:border-[#90132F] dark:bg-[#340F15] dark:text-[#E84366]">
                                <Sparkles className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" />
                                +{feedback.milestoneBonusAwarded} Daily Milestone Bonus
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                                feedback.streakIncreased
                                  ? 'border-rose-300 bg-rose-100 text-rose-900 dark:border-[#90132F] dark:bg-[#340F15] dark:text-[#E84366]'
                                  : 'border-zinc-200 bg-white text-zinc-800 dark:border-[#3F5859] dark:bg-[#080D0F] dark:text-zinc-200'
                              }`}
                            >
                              <Flame className="h-3.5 w-3.5 text-[#FB374F]" />
                              {feedback.dailyStreak ?? learner.dailyStreak}d Streak
                              {feedback.streakIncreased ? ' · Extended!' : ''}
                            </span>
                          </div>
                        )}
                      </div>

                      {feedback.editorial && (
                        <p className="mt-2 text-xs leading-relaxed text-emerald-900 dark:text-emerald-300">
                          {feedback.editorial}
                        </p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
                {/* Step Navigation & Quick Syntax Reference */}
                <div className="mt-5 space-y-4 border-t border-zinc-100 pt-4 dark:border-[#3F5859]/60">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={!prevQuestion}
                      onClick={() => prevQuestion && handleSelectQuestion(prevQuestion)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer whitespace-nowrap"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Previous Lesson
                    </button>

                    <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                      Lesson {activeQuestionIndex + 1} of {languageQuestions.length}
                    </span>

                    {nextQuestion ? (
                      <button
                        type="button"
                        onClick={() => handleSelectQuestion(nextQuestion)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:border-[#D11936] hover:text-[#D11936] dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:hover:border-[#C02042] dark:hover:text-[#E84366] cursor-pointer whitespace-nowrap"
                      >
                        Next Lesson
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onGoToBoss}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D11936]/30 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-[#D11936] hover:bg-rose-100/70 dark:border-[#90132F] dark:bg-[#340F15] dark:text-[#E84366] cursor-pointer whitespace-nowrap"
                      >
                        Take Final Test
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Quick Syntax Reference for Active Language */}
                  <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-3.5 dark:border-[#3F5859]/60 dark:bg-[#0C1315]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        <BookOpen className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                        {activeTrack.label} Quick Syntax
                      </span>
                      {selectedLanguage === 'python' && onOpenPythonLab && (
                        <button
                          type="button"
                          onClick={onOpenPythonLab}
                          className="text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
                        >
                          Test in Python Lab →
                        </button>
                      )}
                    </div>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                      {LANGUAGE_SYNTAX_TIPS[activeQuestion.language].map((tip) => (
                        <div
                          key={tip.title}
                          className="rounded-md border border-zinc-200 bg-white px-2.5 py-2 dark:border-[#3F5859]/60 dark:bg-[#0C1315]"
                        >
                          <p className="text-[11px] font-semibold text-zinc-700 dark:text-[#C8D5D6]">
                            {tip.title}
                          </p>
                          <pre className="mt-1 overflow-x-auto font-mono text-[11px] leading-snug text-zinc-600 dark:text-[#90A7A8]">
                            {tip.example}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <p className="text-sm text-zinc-600 dark:text-[#90A7A8]">Select a mission quest to begin.</p>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
