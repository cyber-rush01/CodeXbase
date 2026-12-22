import { ArrowRight, Crown, Flag, Trophy, User } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { MOTION_EASE_OUT, MOTION_TIMING, computeStaggerDelay } from '../core/motionMath';
import { computeStandingAdvice, formatStudentRankLabel } from '../core/studentLabels';
import type {
  CtfLeaderboardResponse,
  GlobalTopChallengersResponse,
  LearnerStateSnapshot,
} from '../core/types';
import { api } from './api';
import {
  AnimatedProgressBar,
  CodeXShimmerSkeleton,
  SpotlightCard,
} from './MotionPrimitives';
import type { AppTab } from './TopNav';

interface LeaderboardViewProps {
  learner: LearnerStateSnapshot;
  onNavigateTab: (tab: AppTab) => void;
}

export function LeaderboardView({ learner, onNavigateTab }: LeaderboardViewProps) {
  const reducedMotion = useReducedMotion();
  const [boardType, setBoardType] = useState<'xp' | 'ctf'>('xp');
  const [xpData, setXpData] = useState<GlobalTopChallengersResponse | null>(null);
  const [ctfData, setCtfData] = useState<CtfLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getTopChallengers(20),
      api.getCtfLeaderboard(),
    ])
      .then(([xpRes, ctfRes]) => {
        if (!active) return;
        setXpData(xpRes);
        setCtfData(ctfRes);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load the leaderboard right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [learner.xp, learner.ctfFlagsCaptured]);

  const xpLeader = xpData?.topChallengers[0] ?? null;
  const ctfLeader = ctfData?.leader ?? null;
  const topXp = xpLeader?.xp || 1;
  const standingAdvice = computeStandingAdvice(
    xpData?.topChallengers ?? [],
    xpData?.currentUserRank ?? null,
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 space-y-10">
      {/* Clean Page Heading */}
      <section className="flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#3F5859]/60">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            Student Rankings
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-zinc-100">
            Leaderboard — See Who Is #1
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
            Earn XP points by finishing coding lessons and solving challenges. The student with the most points takes 1st Place!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('missions')}
            className="tactile-press btn-sheen inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E11D48] cursor-pointer whitespace-nowrap"
          >
            Earn Points in Lessons
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {loading ? (
        <CodeXShimmerSkeleton variant="cards" />
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
        >
          {error}
        </div>
      ) : (
        <>
          {/* Who Is #1 Highlight Cards */}
          <section aria-label="First Place Leaders" className="grid gap-6 md:grid-cols-2">
            {xpLeader && (
              <SpotlightCard
                accent="cobalt"
                className="rounded-2xl border border-[#D11936]/35 bg-white p-6 sm:p-7 dark:border-[#C02042]/45 dark:bg-[#080D0F]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#D11936] dark:text-[#E84366]">
                      <Crown className="h-4 w-4" aria-hidden="true" />
                      1st Place · Most XP Points
                    </p>
                    <h2
                      data-testid="leaderboard-xp-first-name"
                      className="mt-2 font-display text-2xl font-bold text-zinc-950 dark:text-zinc-100"
                    >
                      {xpLeader.username}
                      {xpLeader.isCurrentUser ? ' (You)' : ''}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-[#90A7A8]">
                      Level {xpLeader.level} · {formatStudentRankLabel(xpLeader.rankTitle)}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                      {xpLeader.xp.toLocaleString()} XP
                    </p>
                    <p className="text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                      Rank #1
                    </p>
                  </div>
                </div>
              </SpotlightCard>
            )}

            {ctfLeader && (
              <SpotlightCard
                accent="emerald"
                className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-7 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#059669] dark:text-emerald-400">
                      <Flag className="h-4 w-4" aria-hidden="true" />
                      1st Place · Challenge Puzzles
                    </p>
                    <h2
                      data-testid="leaderboard-ctf-first-name"
                      className="mt-2 font-display text-2xl font-bold text-zinc-950 dark:text-zinc-100"
                    >
                      {ctfLeader.username}
                      {ctfLeader.isCurrentUser ? ' (You)' : ''}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-[#90A7A8]">
                      {formatStudentRankLabel(ctfLeader.rankTitle)} · {ctfLeader.xp.toLocaleString()} XP
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                      {ctfLeader.flagsCaptured}/{ctfLeader.totalFlags}
                    </p>
                    <p className="text-xs font-semibold text-[#059669] dark:text-emerald-400">
                      Puzzles Solved
                    </p>
                  </div>
                </div>
              </SpotlightCard>
            )}
          </section>

          {/* Simple Personal Standing Bar */}
          <section
            aria-label="Your Current Rank"
            className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
          >
            <div className="flex items-start sm:items-center gap-3.5">
              <div
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 dark:bg-[#10181A] dark:text-zinc-200"
              >
                <User className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
                  Your Position:{' '}
                  <span data-testid="leaderboard-your-rank" className="text-[#D11936] dark:text-[#E84366]">
                    {boardType === 'xp'
                      ? xpData?.currentUserRank
                        ? `#${xpData.currentUserRank} out of ${xpData.totalPlayers}`
                        : 'Not ranked yet'
                      : ctfData?.currentUserRank
                        ? `#${ctfData.currentUserRank} out of ${ctfData.entries.length}`
                        : 'Not ranked yet'}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-[#90A7A8]">
                  {boardType === 'xp'
                    ? standingAdvice
                    : 'Solve harder coding challenges to climb the Puzzle Leaderboard.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab(boardType === 'xp' ? 'missions' : 'ctf')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:border-[#D11936] hover:text-[#D11936] dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:border-[#C02042] dark:hover:text-[#E84366] cursor-pointer whitespace-nowrap"
            >
              {boardType === 'xp' ? 'Go to Lessons' : 'Go to Challenges'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </section>

          {/* Main Ranked Table with Clean Switcher */}
          <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex flex-col gap-4 border-b border-zinc-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#3F5859]/60">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                  {boardType === 'xp' ? 'Overall Points Leaderboard (XP)' : 'Challenge Puzzles Leaderboard'}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#90A7A8]">
                  {boardType === 'xp'
                    ? 'Ranked from highest XP points to lowest.'
                    : 'Ranked by most challenge puzzles solved, then total XP.'}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Leaderboard Category"
                className="flex items-center gap-1 self-start rounded-lg bg-zinc-100 p-1 sm:self-auto dark:bg-[#020103]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={boardType === 'xp'}
                  data-testid="leaderboard-switch-xp"
                  onClick={() => setBoardType('xp')}
                  className={`relative rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    boardType === 'xp'
                      ? 'text-zinc-950 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-white'
                  }`}
                >
                  {boardType === 'xp' && (
                    <motion.span
                      layoutId="main-leaderboard-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                    />
                  )}
                  <span className="relative z-10">Overall Points (XP)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={boardType === 'ctf'}
                  data-testid="leaderboard-switch-ctf"
                  onClick={() => setBoardType('ctf')}
                  className={`relative rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    boardType === 'ctf'
                      ? 'text-zinc-950 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-white'
                  }`}
                >
                  {boardType === 'ctf' && (
                    <motion.span
                      layoutId="main-leaderboard-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                    />
                  )}
                  <span className="relative z-10">Challenge Puzzles</span>
                </button>
              </div>
            </div>

            {boardType === 'xp' ? (
              xpData && xpData.topChallengers.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm" data-testid="leaderboard-xp-table">
                    <thead>
                      <tr className="border-b border-zinc-100 text-xs text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                        <th className="px-6 py-3.5 font-medium">Place</th>
                        <th className="px-4 py-3.5 font-medium">Student</th>
                        <th className="px-4 py-3.5 font-medium">Badge</th>
                        <th className="px-4 py-3.5 font-medium">Progress vs #1</th>
                        <th className="px-6 py-3.5 text-right font-medium">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-[#3F5859]/45">
                      {xpData.topChallengers.map((entry, idx) => {
                        const pct = Math.max(6, Math.round((entry.xp / Math.max(1, topXp)) * 100));
                        return (
                          <motion.tr
                            key={entry.userId}
                            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: MOTION_TIMING.milestoneSec,
                              delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.045, 10),
                              ease: MOTION_EASE_OUT,
                            }}
                            data-testid={`leaderboard-xp-row-${entry.rank}`}
                            className={
                              entry.isCurrentUser
                                ? 'bg-rose-50/50 dark:bg-[#340F15]'
                                : entry.isTopRanked
                                  ? 'bg-zinc-50/70 dark:bg-[#0C1315]'
                                  : undefined
                            }
                          >
                            <td className="px-6 py-4 font-mono font-bold tabular-nums whitespace-nowrap">
                              {entry.isTopRanked ? (
                                <span className="inline-flex items-center gap-1.5 text-[#D11936] dark:text-[#E84366]">
                                  <Crown className="h-4 w-4" aria-hidden="true" />
                                  1st (#1)
                                </span>
                              ) : (
                                <span className="text-zinc-600 dark:text-[#90A7A8]">#{entry.rank}</span>
                              )}
                            </td>
                            <td className="px-4 py-4">
                              <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                                {entry.username}
                              </span>
                              {entry.isCurrentUser && (
                                <span className="ml-2 font-mono text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                                  (You)
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-4 text-xs text-zinc-600 dark:text-[#90A7A8] whitespace-nowrap">
                              Level {entry.level} · {formatStudentRankLabel(entry.rankTitle)}
                            </td>
                            <td className="px-4 py-4 min-w-[150px]">
                              <AnimatedProgressBar
                                pct={pct}
                                barClassName={
                                  entry.isTopRanked
                                    ? 'bg-[#D11936] dark:bg-[#C02042]'
                                    : 'bg-zinc-400 dark:bg-zinc-500'
                                }
                                ariaLabel={`${entry.username} points progress`}
                              />
                            </td>
                            <td className="px-6 py-4 text-right font-mono font-semibold tabular-nums text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                              {entry.xp.toLocaleString()} XP
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-6 py-8 text-sm text-zinc-600 dark:text-[#90A7A8]">
                  No students ranked yet. Finish your first coding lesson to claim #1!
                </p>
              )
            ) : ctfData && ctfData.entries.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm" data-testid="leaderboard-ctf-table">
                  <thead>
                    <tr className="border-b border-zinc-100 text-xs text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                      <th className="px-6 py-3.5 font-medium">Place</th>
                      <th className="px-4 py-3.5 font-medium">Student</th>
                      <th className="px-4 py-3.5 font-medium">Badge</th>
                      <th className="px-4 py-3.5 font-medium">Puzzles Solved</th>
                      <th className="px-6 py-3.5 text-right font-medium">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-[#3F5859]/45">
                    {ctfData.entries.map((entry, idx) => {
                      const pct = Math.round(
                        (entry.flagsCaptured / Math.max(1, entry.totalFlags)) * 100,
                      );
                      return (
                        <motion.tr
                          key={entry.userId}
                          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: MOTION_TIMING.milestoneSec,
                            delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.045, 10),
                            ease: MOTION_EASE_OUT,
                          }}
                          data-testid={`leaderboard-ctf-row-${entry.rank}`}
                          className={
                            entry.isCurrentUser
                              ? 'bg-rose-50/50 dark:bg-[#340F15]'
                              : entry.isLeader
                                ? 'bg-zinc-50/70 dark:bg-[#0C1315]'
                                : undefined
                          }
                        >
                          <td className="px-6 py-4 font-mono font-bold tabular-nums whitespace-nowrap">
                            {entry.isLeader ? (
                              <span className="inline-flex items-center gap-1.5 text-[#D11936] dark:text-[#E84366]">
                                <Crown className="h-4 w-4" aria-hidden="true" />
                                1st (#1)
                              </span>
                            ) : (
                              <span className="text-zinc-600 dark:text-[#90A7A8]">#{entry.rank}</span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {entry.username}
                            </span>
                            {entry.isCurrentUser && (
                              <span className="ml-2 font-mono text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                                (You)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-xs text-zinc-600 dark:text-[#90A7A8] whitespace-nowrap">
                            {formatStudentRankLabel(entry.rankTitle)}
                          </td>
                          <td className="px-4 py-4 min-w-[150px]">
                            <div className="flex items-center gap-3">
                              <div className="flex-1">
                                <AnimatedProgressBar
                                  pct={pct}
                                  barClassName={
                                    entry.isLeader
                                      ? 'bg-[#D11936] dark:bg-[#C02042]'
                                      : 'bg-emerald-500'
                                  }
                                  ariaLabel={`${entry.username} puzzles solved`}
                                />
                              </div>
                              <span className="font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                {entry.flagsCaptured}/{entry.totalFlags}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right font-mono font-semibold tabular-nums text-zinc-700 dark:text-[#C8D5D6] whitespace-nowrap">
                            {entry.xp.toLocaleString()} XP
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-6 py-8 text-sm text-zinc-600 dark:text-[#90A7A8]">
                No challenge scores yet. Solve a challenge puzzle to claim #1!
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
