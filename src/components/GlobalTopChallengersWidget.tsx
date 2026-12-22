import { ArrowRight, Crown, Trophy } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { MOTION_EASE_OUT, MOTION_TIMING, computeStaggerDelay } from '../core/motionMath';
import type { GlobalTopChallengersResponse } from '../core/types';
import { api } from './api';
import { CodeXShimmerSkeleton, ScrollRevealSection } from './MotionPrimitives';
import type { AppTab } from './TopNav';

interface GlobalTopChallengersWidgetProps {
  currentLearnerXp: number;
  onNavigateTab: (tab: AppTab) => void;
}

export function GlobalTopChallengersWidget({
  currentLearnerXp,
  onNavigateTab,
}: GlobalTopChallengersWidgetProps) {
  const reducedMotion = useReducedMotion();
  const [data, setData] = useState<GlobalTopChallengersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getTopChallengers(5)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load rankings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentLearnerXp]);

  const topXp = data?.topChallengers[0]?.xp || 1;
  const firstPlace = data?.topChallengers[0] ?? null;

  return (
    <ScrollRevealSection>
      <section
        aria-labelledby="global-top-challengers-heading"
        data-testid="global-top-challengers-widget"
        className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 transition-colors dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-100 pb-5 dark:border-[#3F5859]/60">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              Class Leaderboard
            </p>
            <h2
              id="global-top-challengers-heading"
              className="mt-1.5 font-display text-xl font-bold text-zinc-950 dark:text-zinc-100"
            >
              Top 5 Students Right Now
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-[#90A7A8]">
              {firstPlace
                ? `${firstPlace.username} is in 1st Place with ${firstPlace.xp.toLocaleString()} XP.`
                : 'Earn XP points in lessons and challenges to reach 1st Place.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {data?.currentUserRank && (
              <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                Your Rank:{' '}
                <strong className="font-semibold text-zinc-950 dark:text-zinc-100">
                  #{data.currentUserRank}
                </strong>{' '}
                of {data.totalPlayers}
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('leaderboard')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] transition-colors cursor-pointer whitespace-nowrap"
            >
              Full Leaderboard
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mt-5">
            <CodeXShimmerSkeleton variant="cards" />
          </div>
        ) : error ? (
          <p className="mt-5 text-sm text-zinc-600 dark:text-[#90A7A8]">{error}</p>
        ) : !data || data.topChallengers.length === 0 ? (
          <p className="mt-5 text-sm text-zinc-600 dark:text-[#90A7A8]">
            No students ranked yet. Finish a lesson to claim the #1 spot!
          </p>
        ) : (
          <ol className="mt-2 divide-y divide-zinc-100 dark:divide-[#3F5859]/45/80">
            {data.topChallengers.map((entry, idx) => {
              const barPct = Math.max(8, Math.round((entry.xp / Math.max(1, topXp)) * 100));
              return (
                <motion.li
                  key={entry.userId}
                  initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: MOTION_TIMING.milestoneSec,
                    delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.055, 5),
                    ease: MOTION_EASE_OUT,
                  }}
                  data-testid={`top-challenger-row-${entry.rank}`}
                  className={`flex items-center justify-between gap-4 py-4 px-3 -mx-3 rounded-lg transition-colors ${
                    entry.isCurrentUser ? 'bg-rose-50/50 dark:bg-[#340F15]' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span
                      className={`inline-flex min-w-[68px] shrink-0 items-center gap-1.5 font-mono text-sm font-bold tabular-nums ${
                        entry.isTopRanked
                          ? 'text-[#D11936] dark:text-[#E84366]'
                          : 'text-zinc-500 dark:text-[#90A7A8]'
                      }`}
                    >
                      {entry.isTopRanked ? (
                        <>
                          <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>1st (#1)</span>
                        </>
                      ) : (
                        <span>#{entry.rank}</span>
                      )}
                    </span>

                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                        {entry.username}
                        {entry.isCurrentUser && (
                          <span className="ml-2 font-mono text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#90A7A8]">
                        Level {entry.level}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-6">
                    <div
                      aria-hidden="true"
                      className="hidden sm:block h-1.5 w-36 md:w-48 overflow-hidden rounded-full bg-zinc-100 dark:bg-[#10181A]"
                    >
                      <div
                        className={`h-full rounded-full ${
                          entry.isTopRanked
                            ? 'bg-[#D11936] dark:bg-[#C02042]'
                            : 'bg-zinc-400 dark:bg-zinc-500'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <span className="min-w-[84px] text-right font-mono text-sm font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
                      {entry.xp.toLocaleString()} XP
                    </span>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        )}
      </section>
    </ScrollRevealSection>
  );
}
