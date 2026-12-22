import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crown,
  Flag,
  Flame,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trophy,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { MOTION_EASE_OUT, MOTION_TIMING, computeStaggerDelay } from '../core/motionMath';
import { formatDifficultyLabel, formatStudentRankLabel } from '../core/studentLabels';
import type {
  CtfFlagChallengeView,
  CtfLeaderboardResponse,
  LanguageSlug,
  LearnerStateSnapshot,
} from '../core/types';
import { api } from './api';
import {
  AnimatedCounter,
  AnimatedProgressBar,
  CelebrationBurst,
  CodeXShimmerSkeleton,
  InlineSpinner,
  SpotlightCard,
} from './MotionPrimitives';
import { PromptText } from './PromptText';

interface CtfArenaViewProps {
  learner: LearnerStateSnapshot;
  onLearnerUpdated: (next: LearnerStateSnapshot) => void;
  onGoToMissions: () => void;
}

const LANG_BADGE: Record<LanguageSlug, string> = {
  python: 'Python',
  sql: 'SQL',
  html_css: 'HTML & CSS',
  javascript: 'JavaScript',
};

const EDITOR_HINT_BY_LANGUAGE: Record<LanguageSlug, string> = {
  python: 'Extra spaces & quote styles are handled automatically',
  sql: 'UPPERCASE or lowercase SQL words both work',
  html_css: 'Extra spaces & semicolons are handled automatically',
  javascript: 'Quotes & semicolons are handled automatically',
};

export function CtfArenaView({
  learner,
  onLearnerUpdated,
  onGoToMissions,
}: CtfArenaViewProps) {
  const reducedMotion = useReducedMotion();
  const [loading, setLoading] = useState(true);
  const [subView, setSubView] = useState<'arena' | 'leaderboard'>('arena');
  const [flags, setFlags] = useState<CtfFlagChallengeView[]>([]);
  const [leaderboard, setLeaderboard] = useState<CtfLeaderboardResponse | null>(null);
  const [capturedCount, setCapturedCount] = useState(learner.ctfFlagsCaptured ?? 0);
  const [totalFlags, setTotalFlags] = useState(learner.ctfTotalFlags ?? 10);
  const [basicsClearedCount, setBasicsClearedCount] = useState(0);
  const [basicsTotalCount, setBasicsTotalCount] = useState(40);
  const [selectedId, setSelectedId] = useState<string>('CTF-01');
  const [codeByQuestion, setCodeByQuestion] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [burstCounter, setBurstCounter] = useState(0);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    message: string;
    flagToken?: string;
    editorial?: string;
    xpAwarded?: number;
    milestoneBonusAwarded?: number;
    dailyStreak?: number;
    streakIncreased?: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getCtfArena(),
      api.getCtfLeaderboard().catch(() => null),
    ])
      .then(([res, lb]) => {
        if (!active) return;
        setFlags(res.flags);
        setCapturedCount(res.capturedCount);
        setTotalFlags(res.totalFlags);
        setBasicsClearedCount(res.basicsClearedCount);
        setBasicsTotalCount(res.basicsTotalCount);
        if (lb) {
          setLeaderboard(lb);
        }
        const drafts: Record<string, string> = {};
        for (const item of res.flags) {
          drafts[item.question.id] = item.question.starterCode;
        }
        setCodeByQuestion((prev) => ({ ...drafts, ...prev }));
        if (res.flags.length > 0) {
          const firstUncaptured = res.flags.find((f) => !f.captured) || res.flags[0];
          setSelectedId(firstUncaptured.question.id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeFlag = useMemo(
    () => flags.find((f) => f.question.id === selectedId) || flags[0] || null,
    [flags, selectedId],
  );

  const progressPct = totalFlags > 0 ? Math.round((capturedCount / totalFlags) * 100) : 0;

  const handleSelectFlag = (item: CtfFlagChallengeView) => {
    setSelectedId(item.question.id);
    setFeedback(null);
  };

  const handleSubmitFlag = async () => {
    if (!activeFlag) return;
    const code = codeByQuestion[activeFlag.question.id] ?? activeFlag.question.starterCode;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.submitCtfFlag(activeFlag.question.id, code);
      onLearnerUpdated(res.snapshot);
      if (res.ctfState) {
        setFlags(res.ctfState.flags);
        setCapturedCount(res.ctfState.capturedCount);
        setTotalFlags(res.ctfState.totalFlags);
        setBasicsClearedCount(res.ctfState.basicsClearedCount);
        setBasicsTotalCount(res.ctfState.basicsTotalCount);
      }
      setFeedback({
        passed: res.passed,
        message: res.message,
        flagToken: res.flagToken,
        editorial: res.editorial,
        xpAwarded: res.xpAwarded,
        milestoneBonusAwarded: res.milestoneBonusAwarded,
        dailyStreak: res.dailyStreak,
        streakIncreased: res.streakIncreased,
      });
      if (res.passed) {
        setBurstCounter((c) => c + 1);
        api
          .getCtfLeaderboard()
          .then(setLeaderboard)
          .catch(() => {});
      }
    } catch (err) {
      setFeedback({
        passed: false,
        message: err instanceof Error ? err.message : 'Unable to verify CTF flag.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 1500);
    } catch {
      // Clipboard unsupported
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 sm:py-9 space-y-6">
      {/* Clean Challenges Header + #1 Leader Readout + Sub-view Switcher */}
      <section className="flex flex-col gap-5 border-b border-zinc-200 pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-[#3F5859]/60">
        <div className="max-w-xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#D11936] dark:text-[#E84366]">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold uppercase tracking-[0.12em]">
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Coding Challenges
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-[#3F5859]">·</span>
            <span className="inline-flex items-center gap-1 font-mono text-zinc-500 dark:text-[#90A7A8]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              No Hints Allowed
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl text-balance dark:text-zinc-100">
            Solve All {totalFlags} Coding Puzzles
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-[#90A7A8]">
            Solve harder puzzles to earn big XP points and climb to 1st Place on the leaderboard.
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center lg:items-end shrink-0">
          <div className="flex flex-wrap items-center gap-5">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">Solved</p>
              <p
                data-testid="ctf-captured-counter"
                className="font-mono text-lg font-bold text-zinc-950 tabular-nums dark:text-zinc-100"
              >
                <AnimatedCounter value={capturedCount} /> / {totalFlags}
                <span className="ml-1.5 text-xs font-semibold text-[#059669] dark:text-emerald-400">
                  ({progressPct}%)
                </span>
              </p>
            </div>
            {leaderboard?.leader && (
              <>
                <div className="h-7 w-px bg-zinc-200 dark:bg-[#3F5859]/45" aria-hidden="true" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
                    1st Place
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubView('leaderboard')}
                    data-testid="ctf-header-leader"
                    className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-zinc-950 hover:text-[#D11936] dark:text-zinc-100 dark:hover:text-[#E84366] cursor-pointer"
                  >
                    <Crown className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                    <span>{leaderboard.leader.username}</span>
                    <span className="text-xs font-normal text-zinc-500 dark:text-[#90A7A8]">
                      ({leaderboard.leader.flagsCaptured}/{totalFlags})
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Segmented View Toggle: Challenge Puzzles | Leaderboard */}
          <div
            role="tablist"
            aria-label="Coding Challenges View Mode"
            className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#020103]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'arena'}
              data-testid="ctf-tab-arena"
              onClick={() => setSubView('arena')}
              className={`relative rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                subView === 'arena'
                  ? 'text-zinc-950 dark:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-white'
              }`}
            >
              {subView === 'arena' && (
                <motion.span
                  layoutId="ctf-subview-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                Puzzles
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'leaderboard'}
              data-testid="ctf-tab-leaderboard"
              onClick={() => setSubView('leaderboard')}
              className={`relative rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                subView === 'leaderboard'
                  ? 'text-zinc-950 dark:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-white'
              }`}
            >
              {subView === 'leaderboard' && (
                <motion.span
                  layoutId="ctf-subview-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                Leaderboard
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Slim Warm-up Tip */}
      {subView === 'arena' && basicsClearedCount < 4 && (
        <div className="flex flex-col gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <p className="flex items-center gap-2 text-xs text-zinc-700 dark:text-[#C8D5D6]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-zinc-950 dark:text-zinc-100">
                New to coding? ({basicsClearedCount}/{basicsTotalCount} lessons done):
              </strong>{' '}
              Try a few easy Lessons first to warm up before these harder puzzles.
            </span>
          </p>
          <button
            type="button"
            onClick={onGoToMissions}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
          >
            Go to Easy Lessons
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <CodeXShimmerSkeleton variant="workspace" />
          </div>
          <div className="lg:col-span-8">
            <CodeXShimmerSkeleton variant="workspace" />
          </div>
        </div>
      ) : subView === 'leaderboard' ? (
        <section
          aria-labelledby="ctf-leaderboard-heading"
          data-testid="ctf-leaderboard-panel"
          className="space-y-6"
        >
          {/* #1 Leader & Personal Standing Callouts */}
          <div className="grid gap-5 md:grid-cols-2">
            {leaderboard?.leader && (
              <SpotlightCard
                accent="cobalt"
                className="rounded-xl border border-[#D11936]/40 bg-white p-6 dark:border-[#90132F] dark:bg-[#080D0F]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#D11936] dark:text-[#E84366]">
                      <Crown className="h-4 w-4" aria-hidden="true" />
                      1st Place · Challenge Leader
                    </p>
                    <h2
                      id="ctf-leaderboard-heading"
                      className="mt-2 font-display text-2xl font-bold text-zinc-950 dark:text-zinc-100"
                    >
                      {leaderboard.leader.username}
                      {leaderboard.leader.isCurrentUser ? ' (You)' : ''}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-[#90A7A8]">
                      {formatStudentRankLabel(leaderboard.leader.rankTitle)}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                      {leaderboard.leader.flagsCaptured}/{leaderboard.totalFlags}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                      {leaderboard.leader.xp.toLocaleString()} XP
                    </p>
                  </div>
                </div>
                <div className="mt-4">
                  <AnimatedProgressBar
                    pct={Math.round((leaderboard.leader.flagsCaptured / Math.max(1, leaderboard.totalFlags)) * 100)}
                    barClassName="bg-[#D11936] dark:bg-[#C02042]"
                    ariaLabel="First place challenge progress"
                  />
                </div>
              </SpotlightCard>
            )}

            <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
                    Your Rank
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                    {leaderboard?.currentUserRank ? `Rank #${leaderboard.currentUserRank}` : 'Unranked'}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-[#90A7A8]">
                    {learner.username} · {formatStudentRankLabel(learner.rankTitle)}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                    {capturedCount}/{totalFlags}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                    {learner.xp.toLocaleString()} XP
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3.5 dark:border-[#3F5859]/60">
                <p className="text-xs text-zinc-600 dark:text-[#90A7A8]">
                  Solve more puzzles to move up toward 1st Place!
                </p>
                <button
                  type="button"
                  onClick={() => setSubView('arena')}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#E11D48] cursor-pointer whitespace-nowrap"
                >
                  Back to Puzzles
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Ranked Leaderboard Table */}
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4 dark:border-[#3F5859]/60">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  Challenge Leaderboard
                </h3>
              </div>
              <span className="font-mono text-xs text-zinc-500 dark:text-[#90A7A8]">
                Most Solved → Most XP
              </span>
            </div>

            {leaderboard && leaderboard.entries.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-100 text-xs text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                      <th className="px-6 py-3 font-medium">Place</th>
                      <th className="px-4 py-3 font-medium">Student</th>
                      <th className="px-4 py-3 font-medium">Badge</th>
                      <th className="px-4 py-3 font-medium">Puzzles Solved</th>
                      <th className="px-6 py-3 text-right font-medium">Total XP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-[#3F5859]/45">
                    {leaderboard.entries.map((entry, idx) => {
                      const flagPct = Math.round((entry.flagsCaptured / Math.max(1, entry.totalFlags)) * 100);
                      return (
                        <motion.tr
                          key={entry.userId}
                          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: MOTION_TIMING.milestoneSec,
                            delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.055, 10),
                            ease: MOTION_EASE_OUT,
                          }}
                          data-testid={`ctf-leaderboard-row-${entry.rank}`}
                          className={
                            entry.isCurrentUser
                              ? 'bg-rose-50/50 dark:bg-[#340F15]'
                              : entry.isLeader
                                ? 'bg-zinc-50/80 dark:bg-[#0C1315]'
                                : undefined
                          }
                        >
                          <td className="px-6 py-4 font-mono font-bold tabular-nums">
                            {entry.isLeader ? (
                              <span className="inline-flex items-center gap-1.5 text-[#D11936] dark:text-[#E84366]">
                                <Crown className="h-4 w-4" aria-hidden="true" />
                                1st (#1)
                              </span>
                            ) : (
                              <span className="text-zinc-700 dark:text-[#C8D5D6]">#{entry.rank}</span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {entry.username}
                            </span>
                            {entry.isCurrentUser && (
                              <span className="ml-2 font-mono text-[11px] font-semibold text-[#D11936] dark:text-[#E84366]">
                                (You)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-xs text-zinc-600 dark:text-[#90A7A8]">
                            {formatStudentRankLabel(entry.rankTitle)}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3 min-w-[140px]">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-[#3F5859]/45">
                                <div
                                  className={`h-full rounded-full ${
                                    entry.isLeader ? 'bg-[#D11936] dark:bg-[#C02042]' : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${flagPct}%` }}
                                />
                              </div>
                              <span className="font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                {entry.flagsCaptured}/{entry.totalFlags}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-[#C8D5D6]">
                            {entry.xp.toLocaleString()} XP
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-6 py-6 text-sm text-zinc-600 dark:text-[#90A7A8]">
                No scores yet.
              </p>
            )}
          </div>
        </section>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Rail: Staggered 10 Target Puzzles */}
          <aside
            aria-label="10 Coding Puzzles"
            className="min-w-0 rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
              <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                10 Coding Puzzles
              </h2>
              <span className="shrink-0 font-mono text-xs text-zinc-500 dark:text-[#90A7A8]">
                Medium – Hard
              </span>
            </div>

            <div className="space-y-1.5">
              {flags.map((item, idx) => {
                const isSelected = activeFlag?.question.id === item.question.id;
                return (
                  <motion.button
                    key={item.question.id}
                    type="button"
                    initial={reducedMotion ? false : { opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: MOTION_TIMING.milestoneSec,
                      delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.04, 10),
                      ease: MOTION_EASE_OUT,
                    }}
                    onClick={() => handleSelectFlag(item)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D11936]/10 font-medium text-[#D11936] dark:bg-[#340F15] dark:text-[#E84366]'
                        : 'text-zinc-700 hover:bg-zinc-50 dark:text-[#C8D5D6] dark:hover:bg-[#182528]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        <span className="mr-1.5 font-mono text-xs text-zinc-400">
                          {String(item.flagNumber).padStart(2, '0')}
                        </span>
                        {item.question.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                        {LANG_BADGE[item.question.language]} · {formatDifficultyLabel(item.question.difficulty)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs tabular-nums">
                      {item.captured ? (
                        <span className="inline-flex items-center gap-1 text-[#059669] dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Solved
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-zinc-400 dark:text-[#90A7A8]">
                          <Lock className="h-3 w-3" />
                          Unsolved
                        </span>
                      )}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </aside>

          {/* Right Stage: Puzzle Editor */}
          <main className="min-w-0 rounded-xl border border-zinc-200 bg-white p-6 sm:p-7 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-8">
            {activeFlag ? (
              <motion.div
                key={activeFlag.question.id}
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4 dark:border-[#3F5859]/60">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-zinc-500 dark:text-[#90A7A8]">
                      Puzzle #{activeFlag.flagNumber} · {LANG_BADGE[activeFlag.question.language]} ·{' '}
                      {activeFlag.question.topic} · {formatDifficultyLabel(activeFlag.question.difficulty)}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
                      {activeFlag.question.title}
                    </h2>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs font-semibold text-zinc-700 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200">
                    <Terminal className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" />
                    +{activeFlag.question.difficulty * 75} XP Reward
                  </div>
                </div>

                {/* Solved Badge Banner (if previously solved) */}
                {activeFlag.captured && activeFlag.flagToken && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800/70 dark:bg-emerald-950/40">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      <Flag className="h-4 w-4 text-[#059669] dark:text-emerald-400" />
                      <span>Puzzle Flag Code:</span>
                      <code className="rounded bg-white px-2 py-0.5 font-mono text-xs text-emerald-800 dark:bg-[#080D0F] dark:text-emerald-300">
                        {activeFlag.flagToken}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyToken(activeFlag.flagToken!)}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100/60 dark:border-emerald-800 dark:bg-[#080D0F] dark:text-emerald-300 cursor-pointer"
                    >
                      {copiedToken === activeFlag.flagToken ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Code
                        </>
                      )}
                    </button>
                  </div>
                )}

                <PromptText
                  text={activeFlag.question.prompt}
                  className="mt-4 text-sm leading-relaxed text-zinc-700 dark:text-[#C8D5D6]"
                />

                <div className="mt-4 overflow-x-auto rounded-lg bg-zinc-50 px-4 py-3 font-mono text-xs text-zinc-700 dark:bg-[#10181A] dark:text-[#C8D5D6]">
                  Sample: {activeFlag.question.sampleCase}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-zinc-100 py-3 text-xs text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" />
                    Hints are turned off here so everyone competes fairly.
                  </span>
                </div>

                {/* Editor */}
                <div className="mt-4">
                  <label
                    htmlFor="ctf-code-editor"
                    className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-zinc-500 dark:text-[#90A7A8]"
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Code2 className="h-3.5 w-3.5" />
                      {LANG_BADGE[activeFlag.question.language]} Answer
                    </span>
                    <span>{EDITOR_HINT_BY_LANGUAGE[activeFlag.question.language]}</span>
                  </label>
                  <textarea
                    id="ctf-code-editor"
                    rows={9}
                    spellCheck={false}
                    value={codeByQuestion[activeFlag.question.id] ?? activeFlag.question.starterCode}
                    onChange={(e) =>
                      setCodeByQuestion((prev) => ({
                        ...prev,
                        [activeFlag.question.id]: e.target.value,
                      }))
                    }
                    className="code-editor w-full rounded-lg border border-zinc-700 bg-[#09090B] p-4 font-mono text-sm leading-relaxed text-zinc-100 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#020103] dark:focus:border-[#C02042]"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCodeByQuestion((prev) => ({
                        ...prev,
                        [activeFlag.question.id]: activeFlag.question.starterCode,
                      }))
                    }
                    className="rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:bg-[#182528] cursor-pointer"
                  >
                    Reset Starter Code
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmitFlag}
                    disabled={submitting}
                    className="tactile-press btn-sheen w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D48] cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? <InlineSpinner className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {submitting ? 'Checking...' : 'Check Solution'}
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
                          {feedback.passed ? 'Flag Captured · ' : 'Locked · '}
                          {feedback.message}
                        </p>

                        {feedback.passed && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-emerald-800 tabular-nums dark:border-emerald-800 dark:bg-[#080D0F] dark:text-emerald-300">
                              <Award className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              +{feedback.xpAwarded ?? 0} XP
                            </span>
                            {(feedback.milestoneBonusAwarded ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-xs font-semibold text-[#D11936] tabular-nums dark:border-[#90132F] dark:bg-[#340F15] dark:text-[#E84366]">
                                <Sparkles className="h-3.5 w-3.5" />
                                +{feedback.milestoneBonusAwarded} Daily Milestone
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-zinc-800 tabular-nums dark:border-[#3F5859] dark:bg-[#080D0F] dark:text-zinc-200">
                              <Flame className="h-3.5 w-3.5 text-[#FB374F]" />
                              {feedback.dailyStreak ?? learner.dailyStreak}d Streak
                            </span>
                          </div>
                        )}
                      </div>

                      {feedback.flagToken && (
                        <p className="relative z-10 mt-2 font-mono text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                          Token Unlocked: {feedback.flagToken}
                        </p>
                      )}
                      {feedback.editorial && (
                        <PromptText
                          text={feedback.editorial}
                          className="relative z-10 mt-1.5 text-xs leading-relaxed text-emerald-900 dark:text-emerald-300"
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ) : (
              <p className="text-sm text-zinc-600 dark:text-[#90A7A8]">Select a target flag to start.</p>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
